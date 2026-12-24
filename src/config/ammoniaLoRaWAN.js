import { payloadBytes } from "./lorawanRecord"

// Ammonia Sensor (LoRaWAN mode) uplink decoding. Mirrors ttn/uplink_formatter.js on the
// feature/lorawan-otaa-as923 branch of the Ammonia-Sensor-ATmega328P firmware - keep in sync with it
// and with set_payload() and set_startup_message().
//
// FPort 1 - reading (a periodic average, or a fast-path alert), 3 bytes:
//   [0..1] ppm x 100 (0 to 655.35, clamped at both ends)
//   [2]    mode: 0xFF until 3 readings have been transmitted since power-up, else 0x00
//   Earlier builds sent 2 bytes: [0] ppm x 10 (0 to 25.5, clamped)   [1] mode
// FPort 2 - startup, once after every power-up or reset, as text: firmware version and restart
//   reason, e.g. "2.0 P" or "2.0 L1234"

const RESET_REASONS = {
    P: "Power-on (RAM lost: first power-up, or power off for a while)",
    E: "Reset with the RAM kept (reset pin, serial adapter, or a short supply dip)",
    C: "Firmware crash (restarted without a reset)",
    T: "Radio did not finish transmitting (check DIO0)",
    R: "Radio did not finish receiving",
    L: "LMIC internal check failed at line ",
}

function decodeReading(b) {
    let ppm, clamped
    if (b.length === 3) {
        const raw = (b[0] << 8) | b[1]
        ppm = raw / 100
        clamped = raw === 0xffff
    } else if (b.length === 2) {
        ppm = b[0] / 10
        clamped = b[0] === 0xff
    } else {
        return null
    }
    return { event: "reading", ammoniaPpm: ppm, clamped, testMode: b[b.length - 1] === 0xff }
}

function decodeStartup(text) {
    const [firmwareVersion, reason] = text.split(" ")
    const data = { event: "startup", firmwareVersion }
    if (reason) {
        const known = RESET_REASONS[reason[0]]
        data.resetReason = known ? known + reason.slice(1) : `Unknown (${reason})`
    }
    return data
}

// Decoded data for one LoRaWAN record, or null for uplinks without a sensor payload (e.g. MAC-only)
// so they can be filtered out.
export function getAmmoniaUplink(res) {
    const bytes = payloadBytes(res)
    if (!bytes) return null
    if (res.f_port === 1) return decodeReading(bytes)
    if (res.f_port === 2) return decodeStartup(String.fromCharCode(...bytes))
    return null
}
