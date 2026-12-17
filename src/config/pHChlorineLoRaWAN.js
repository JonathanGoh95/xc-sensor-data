import { payloadBytes } from "./lorawanRecord"

// pH + Chlorine Sensor (LoRaWAN mode) uplink decoding. Mirrors ttn/uplink_formatter.js in the
// pH-Chlorine-Sensor-Heltec-ESP32S3 firmware - keep in sync with it and with sendUplink() / MsgType.
//
// Payload (big-endian), 7 bytes on FPort 1:
//   [0]    message type: 0 boot, 1 data (routine), 2 manual (Send this reading), 3 calibrated
//   [1..2] pH x 100 (0xFFFF = pH probe not read)
//   [3..4] temperature x 10 in deg C, signed (0x7FFF = pH probe not read)
//   [5..6] residual chlorine x 100 in mg/L (0xFFFF = chlorine probe not read)

const EXPECTED_LEN = 7
const MSG_TYPES = { 0: "boot", 1: "data", 2: "manual", 3: "calibrated" }

// Same output shape as the TTN formatter's `data`, or null if the payload isn't 7 bytes.
function decodePHChlorineBytes(b) {
    if (b.length !== EXPECTED_LEN) return null
    const u16 = (i) => (b[i] << 8) | b[i + 1]
    const s16 = (i) => { const v = u16(i); return v & 0x8000 ? v - 0x10000 : v }
    const ph = u16(1)
    const temp = u16(3)
    const chlorine = u16(5)
    return {
        msg_type: MSG_TYPES[b[0]] !== undefined ? MSG_TYPES[b[0]] : b[0],
        ph: ph === 0xFFFF ? null : ph / 100,
        temperature_c: temp === 0x7FFF ? null : s16(3) / 10,
        chlorine_mg_l: chlorine === 0xFFFF ? null : chlorine / 100,
        ph_ok: ph !== 0xFFFF,
        temperature_ok: temp !== 0x7FFF,
        chlorine_ok: chlorine !== 0xFFFF,
    }
}

// Decoded pH + Chlorine data for one LoRaWAN record. Uses TTN's decoded_payload when the formatter
// is installed, otherwise decodes frm_payload_hex here. Returns null for uplinks without a pH +
// Chlorine payload (e.g. MAC-only uplinks) so they can be filtered out.
export function getPHChlorineUplink(res) {
    if (res.decoded_payload?.ph_ok !== undefined) return res.decoded_payload
    const bytes = payloadBytes(res)
    return bytes && decodePHChlorineBytes(bytes)
}
