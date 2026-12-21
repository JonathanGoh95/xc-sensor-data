import { payloadBytes } from "./lorawanRecord"

// Toilet Panel (Touchscreen, LoRaWAN mode) uplink decoding. Mirrors ttn/uplink_formatter.js on the
// feature/lorawan-otaa-as923 branch of the Toilet-Screen-Panel-ATmega328P firmware - keep in sync
// with it and with do_send(), send_startup() and send_heartbeat().
//
// FPort 1 - rating (3 bytes):
//   [0] upper 4 bits: rating 1 to 5, lower 4 bits: faults (bits 8 to 11)
//       (a plain rating, e.g. 0x05, is also accepted)
//   [1] faults (bits 0 to 7)   [2] mode (0x00 normal, 0xFF test)
//   Early builds sent the panel's 12-byte header (device ID + sequence counter) in front.
// FPort 2 - startup, once after every power-up or reset, as text: firmware version, restart reason
//   and details of the time before it, e.g. "1.4 B,V2744,S612,LL,T" (early builds: only "1.4")
// FPort 3 - heartbeat, after 30 minutes without another uplink:
//   [0..2] uptime in minutes   [3..] firmware version as text, plus " D" if the radio's DIO1 fails

const PANEL_HEADER = 12
const RATING_LEN = 3

const FAULT_NAMES = {
    4: "Wet Floor",
    5: "Odour",
    6: "Dirty Urinal",
    7: "Dirty Cubicle",
    8: "Dirty Basin",
    9: "Bin is Full",
    10: "No Toilet Paper",
    11: "No Soap",
}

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
    P: "Reading from the panel",
    U: "Giving an uplink to LMIC",
    R: "Replying to the panel",
    O: "Other",
}

const toText = (bytes) => String.fromCharCode(...bytes)

// Null if it isn't a rating: early builds also forwarded the panel's log messages on this port,
// which the firmware now drops by the same length and mode checks.
function decodeRating(bytes) {
    if (bytes.length !== RATING_LEN && bytes.length !== PANEL_HEADER + RATING_LEN) return null
    const [first, second, mode] = bytes.slice(-RATING_LEN)
    if (mode !== 0x00 && mode !== 0xff) return null
    const packed = first >= 0x10
    const rating = packed ? first >> 4 : first
    const faultBits = packed ? second | ((first & 0x0f) << 8) : second
    const faults = []
    for (let bit = 0; bit < 12; bit++) {
        if (faultBits & (1 << bit)) faults.push(FAULT_NAMES[bit] ?? `Unknown fault (bit ${bit})`)
    }
    return {
        event: "rating",
        rating: rating >= 1 && rating <= 5 ? rating : null,
        ratingRaw: first,
        faults,
        testMode: mode === 0xff,
    }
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
    if (bytes.length < 3) return null
    const [firmwareVersion, flag] = toText(bytes.slice(3)).split(" ")
    return {
        event: "heartbeat",
        uptimeMinutes: (bytes[0] << 16) | (bytes[1] << 8) | bytes[2],
        firmwareVersion,
        dio1Failed: flag === "D",
    }
}

// Decoded data for one LoRaWAN record, or null for uplinks without a panel payload (e.g. MAC-only)
// so they can be filtered out. Always decodes frm_payload_hex: TTN's decoded_payload is stored as
// the formatter was on the day, and older versions of it read the same bytes differently.
export function getTouchUplink(res) {
    const bytes = payloadBytes(res)
    if (!bytes) return null
    if (res.f_port === 1) return decodeRating(bytes)
    if (res.f_port === 2) return decodeStartup(toText(bytes))
    if (res.f_port === 3) return decodeHeartbeat(bytes)
    return null
}
