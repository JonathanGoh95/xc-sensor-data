import { payloadBytes } from "./lorawanRecord"

// Waterflow Sensor (LoRaWAN mode) uplink decoding. Mirrors ttn/uplink_formatter.js on the
// feature/ble-lorawan-integration branch of the Waterflow-Sensor-Heltec-ESP32S3 firmware - keep in
// sync with it and with set_payload().
//
// FPort 1, 7 bytes (big-endian):
//   [0]    message type
//   [1]    calibration mode: 0x00 normal, 0xFF calibration
//   [2]    calibration coefficient x100
//   [3..6] litres x100 counted since the packet before (about 6 hours)

const PAYLOAD_LEN = 7
const MESSAGE_TYPES = {
    0: "Boot",
    1: "Data",
    2: "Manual",
    3: "Resend (litres from an earlier window)", // that window's first send failed
    4: "Calibration",
}

// Decoded data for one LoRaWAN record, or null for uplinks without a waterflow payload (e.g.
// MAC-only) so they can be filtered out.
export function getWaterflowUplink(res) {
    const b = payloadBytes(res)
    if (!b || res.f_port !== 1 || b.length !== PAYLOAD_LEN) return null
    return {
        messageType: MESSAGE_TYPES[b[0]] ?? `Unknown (${b[0]})`,
        calibMode: b[1] === 0xff ? 0 : b[1] === 0 ? 1 : 2, // position on the chart's Status axis
        calibCoef: b[2] / 100,
        numLitres: (((b[3] << 24) | (b[4] << 16) | (b[5] << 8) | b[6]) >>> 0) / 100,
    }
}
