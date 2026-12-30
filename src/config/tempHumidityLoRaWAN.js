import { payloadBytes } from "./lorawanRecord"

// Temperature & Humidity Sensor (LoRaWAN mode) uplink decoding. Mirrors ttn/uplink_formatter.js in
// the Temperature-Humidity-Sensor-Heltec-ESP32S3 firmware - keep in sync with it and with
// sendUplink(), MsgType and SensorStatus.
//
// Payload (big-endian), 7 bytes on FPort 1:
//   [0]    message type: 0 boot, 1 heartbeat, 2 alert (transmitter fault), 3 cleared, 4 manual
//   [1]    transmitter's MODBUS address
//   [2]    transmitter status: 0 ok, 1 not answering, 2 invalid reading, 3 probe abnormal
//   [3..4] temperature x 10 in deg C, signed (0x7FFF = no reading)
//   [5..6] humidity x 10 in %RH (0xFFFF = no reading)

const EXPECTED_LEN = 7
const MSG_TYPES = { 0: "boot", 1: "heartbeat", 2: "alert", 3: "cleared", 4: "manual" }
const STATUSES = { 0: "ok", 1: "no_reply", 2: "invalid_reading", 3: "probe_abnormal" }

// Same output shape as the TTN formatter's `data`, or null if the payload isn't 7 bytes.
function decodeTempHumidityBytes(b) {
    if (b.length !== EXPECTED_LEN) return null
    const u16 = (i) => (b[i] << 8) | b[i + 1]
    const s16 = (i) => { const v = u16(i); return v & 0x8000 ? v - 0x10000 : v }
    const temp = u16(3)
    const hum = u16(5)
    return {
        msg_type: MSG_TYPES[b[0]] !== undefined ? MSG_TYPES[b[0]] : b[0],
        sensor_address: b[1],
        status: STATUSES[b[2]] !== undefined ? STATUSES[b[2]] : b[2],
        status_code: b[2],
        sensor_fault: b[2] !== 0,
        temperature_c: temp === 0x7FFF ? null : s16(3) / 10,
        humidity_rh: hum === 0xFFFF ? null : hum / 10,
        temperature_raw: temp,
        humidity_raw: hum,
    }
}

// Decoded data for one LoRaWAN record. Uses TTN's decoded_payload when the formatter is installed,
// otherwise decodes frm_payload_hex here. Returns null for uplinks without a sensor payload
// (e.g. MAC-only uplinks) so they can be filtered out.
export function getTempHumidityUplink(res) {
    if (res.decoded_payload?.humidity_raw !== undefined) return res.decoded_payload
    const bytes = payloadBytes(res)
    return bytes && decodeTempHumidityBytes(bytes)
}
