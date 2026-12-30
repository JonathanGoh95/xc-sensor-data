import { payloadBytes } from "./lorawanRecord"

// pH Sensor (LoRaWAN mode) uplink decoding. Mirrors ttn/uplink_formatter.js on the
// feature/ble-lorawan-integration branch of the pH-Sensor-Heltec-ESP32S3 firmware - keep in sync
// with it and with sendUplink() / MsgType.
//
// Payload (big-endian), 5 bytes on FPort 1:
//   [0]    message type: 0 boot, 1 data (routine), 2 manual (Send this reading), 3 calibrated
//   [1..2] pH x 100 (0xFFFF = no samples)
//   [3..4] temperature x 10 in deg C, signed (0x7FFF = probe not read)

const EXPECTED_LEN = 5
const MSG_TYPES = { 0: "boot", 1: "data", 2: "manual", 3: "calibrated" }

// Same output shape as the TTN formatter's `data`, or null if the payload isn't 5 bytes.
function decodePHBytes(b) {
    if (b.length !== EXPECTED_LEN) return null
    const u16 = (i) => (b[i] << 8) | b[i + 1]
    const s16 = (i) => { const v = u16(i); return v & 0x8000 ? v - 0x10000 : v }
    const ph = u16(1)
    const temp = u16(3)
    return {
        msg_type: MSG_TYPES[b[0]] !== undefined ? MSG_TYPES[b[0]] : b[0],
        ph: ph === 0xFFFF ? null : ph / 100,
        temperature_c: temp === 0x7FFF ? null : s16(3) / 10,
        ph_ok: ph !== 0xFFFF,
        temperature_ok: temp !== 0x7FFF,
    }
}

// Decoded pH data for one LoRaWAN record. Uses TTN's decoded_payload when the formatter is
// installed, otherwise decodes frm_payload_hex here. Returns null for uplinks without a pH payload
// (e.g. MAC-only uplinks) so they can be filtered out.
export function getPHUplink(res) {
    if (res.decoded_payload?.ph_ok !== undefined) return res.decoded_payload
    const bytes = payloadBytes(res)
    return bytes && decodePHBytes(bytes)
}
