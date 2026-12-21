import { payloadBytes } from "./lorawanRecord"

// Soil Sensor (LoRaWAN mode) uplink decoding. Mirrors ttn/uplink_formatter.js on the
// feature/lorawan-otaa-as923 branch of the Soil-Sensor-ATmega328PB firmware - keep in sync with it
// and with buildAndSend().
//
// Payload (big-endian), 11 bytes on FPort 1: the LoRa packet's fields without the device ID and
// sequence counter, which the DevEUI and the frame counter replace.
//   [0..1]  dry reference (ADC)
//   [2..3]  raw moisture (ADC)
//   [4..5]  LDR (ADC, offset-corrected)
//   [6..7]  temperature x 10 in deg C, signed
//   [8..9]  moisture percentage x 10, signed
//   [10]    mode
// The first packet after a restart only checks the dry reference: raw moisture repeats it, and LDR
// and temperature are sent as 0 without being measured.

const EXPECTED_LEN = 11

// Same output shape as the TTN formatter's `data`, or null for uplinks without a soil payload (e.g.
// MAC-only uplinks) so they can be filtered out.
export function getSoilUplink(res) {
    const b = payloadBytes(res)
    if (b?.length !== EXPECTED_LEN) return null
    const u16 = (i) => (b[i] << 8) | b[i + 1]
    const s16 = (i) => { const v = u16(i); return v & 0x8000 ? v - 0x10000 : v }
    return {
        dryReference: u16(0),
        rawMoisture: u16(2),
        ldr: u16(4),
        temperatureC: s16(6) / 10,
        moisturePercent: s16(8) / 10,
        mode: b[10],
    }
}
