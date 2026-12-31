import { payloadBytes } from "./lorawanRecord"
import { panelFor } from "./touchTemplates"

// Toilet Panel (Touchscreen, LoRaWAN mode) uplink decoding. Mirrors the TTN uplink formatter for the
// touchscreen panels - keep in sync with it, except that a rating of 0 is a heartbeat here.
//
// FPort 1 - press (3 bytes). The layout depends on the panel's design, which the uplink doesn't say,
//   so every reading is given. Bits, counted from the first one sent:
//   Legacy / Template 1: 1 to 3 rating, 4 to 22 faults 1 to 19
//   Template 2:          0 to 2 item, 3 to 5 rating, 6 to 13 faults 1 to 8
//   Template 3:          0 to 2 item, 3 to 5 rating
//   Faults are numbers, as their names are set per panel (touchTemplates.js).
//   A rating of 0 is a heartbeat: some panels send their own on this port, e.g. 800000 every 30
//   minutes from panel 0080. It has no uptime or firmware version.
// FPort 2 - startup, once after every power-up or reset, as text: firmware version, restart reason
//   and details of the time before it, e.g. "3.0 B,V2744,S612,LL,T" (early builds: only "1.4")
// FPort 3 - heartbeat, after 30 minutes without another uplink:
//   [0..2] uptime in minutes   [3..] firmware version as text, plus " D" if the radio's DIO1 fails.
//   The " D" is ignored: the firmware works without DIO1, and the hardware is not changing.
// FPort 4 - test, from "Send Test Payload" on the Pi's setup page (4 bytes):
//   [0..3] time on the Pi's clock, in Unix seconds
// Anything else is unknown, e.g. the 15-byte uplinks of early builds on FPort 1.

const RESET_REASONS = {
    P: "Power-on",
    B: "Supply voltage dropped (brown-out, or power switched off and on)",
    E: "Reset without a supply drop (e.g. reset pin or serial adapter)",
    C: "Firmware crash (restarted without a reset)",
    T: "Radio did not finish transmitting (check DIO0)",
    R: "Radio did not finish receiving (check DIO1)",
    L: "LMIC internal check failed at line ",
}

// What the firmware was doing before the restart
const STEPS = {
    S: "Starting up",
    L: "Running LMIC",
    P: "Reading from the Pi",
    U: "Giving an uplink to LMIC",
    R: "Replying to the Pi",
    O: "Other",
}

const toText = (bytes) => String.fromCharCode(...bytes)

const unknown = (warning) => ({ event: "unknown", warning })

// `template` is the panel's, or undefined if it isn't known: then the rating has to be 0 in every one
function decodePress(bytes, template) {
    const bits = Array.from(bytes, (b) => b.toString(2).padStart(8, "0")).join("")
    const number = (start) => parseInt(bits.slice(start, start + 3), 2)
    // Without a rating, the fault bits don't mean anything
    const reading = (ratingAt, faultsAt, faultCount) => {
        const rating = Math.min(5, number(ratingAt))
        const faults = []
        for (let i = 0; rating && i < faultCount; i++) {
            if (bits[faultsAt + i] === "1") faults.push(i + 1)
        }
        return { rating, faults }
    }
    const item = number(0)
    const readings = {
        template1: reading(1, 4, 19),
        template2: { item, ...reading(3, 6, 8) },
        template3: { item, rating: reading(3, 6, 0).rating },
    }
    const used = template ? [readings[`template${template}`]] : Object.values(readings)
    if (used.every(({ rating }) => rating === 0)) return { event: "heartbeat" }
    return { event: "press", ...readings }
}

function decodeStartup(text) {
    const [firmwareVersion] = text.split(" ")
    const [reason, ...details] = text.slice(firmwareVersion.length + 1).split(",")
    const data = { event: "startup", firmwareVersion }
    if (reason) {
        const known = RESET_REASONS[reason[0]]
        data.resetReason = known ? known + reason.slice(1) : `Unknown (${reason})`
    }
    // The rest is about the time before the restart
    for (const field of details) {
        const value = field.slice(1)
        if (field[0] === "V") data.lowestSupplyMillivolts = parseInt(value, 10)
        else if (field[0] === "S") data.lowestFreeStackBytes = parseInt(value, 10)
        else if (field[0] === "L") data.lastStep = STEPS[value] ?? value
        else if (field[0] === "T") data.wasTransmitting = true
    }
    return data
}

function decodeHeartbeat(bytes) {
    if (bytes.length < 3) return unknown(`Expected at least 3 bytes, got ${bytes.length}`)
    const [firmwareVersion] = toText(bytes.slice(3)).split(" ")
    return {
        event: "heartbeat",
        uptimeMinutes: (bytes[0] << 16) | (bytes[1] << 8) | bytes[2],
        firmwareVersion,
    }
}

function decodeTest(bytes) {
    if (bytes.length !== 4) return unknown(`Expected 4 bytes, got ${bytes.length}`)
    return { event: "test", piTime: bytes.reduce((seconds, b) => seconds * 256 + b, 0) }
}

// Decoded data for one LoRaWAN record, or null for uplinks without a payload (e.g. MAC-only) so they
// can be filtered out. Always decodes frm_payload_hex: TTN's decoded_payload is stored as the
// formatter was on the day, and older versions of it read the same bytes differently.
export function getTouchUplink(res) {
    const bytes = payloadBytes(res)
    if (!bytes) return null
    if (res.f_port === 1 && bytes.length === 3) return decodePress(bytes, panelFor(res.dev_eui)?.template)
    if (res.f_port === 2) return decodeStartup(toText(bytes))
    if (res.f_port === 3) return decodeHeartbeat(bytes)
    if (res.f_port === 4) return decodeTest(bytes)
    return unknown("Unrecognised port or length")
}
