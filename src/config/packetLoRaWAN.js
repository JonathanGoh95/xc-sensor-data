import { payloadBytes } from "./lorawanRecord"

// Packet Sender (LoRaWAN mode) uplink decoding. Mirrors ttn/uplink_formatter.js in the
// Heltec-LoRa-Packet-Sender firmware - keep in sync with it and with transmitLoRaWAN().
//
// FPort 1, 5 bytes: [0] message type   [1..4] sequence number (big-endian)
// The sender counts every packet since it started (or since the count was reset from the app),
// including sends that failed. The LoRaWAN frame counter only counts uplinks that went out, so the
// two differ.

const PAYLOAD_LEN = 5
const MESSAGE_TYPES = { 0: "Boot", 1: "Data" }

// Decoded data for one LoRaWAN record, or null for uplinks without a packet sender payload (e.g.
// MAC-only) so they can be filtered out.
export function getPacketUplink(res) {
    const b = payloadBytes(res)
    if (!b || res.f_port !== 1 || b.length !== PAYLOAD_LEN) return null
    return {
        messageType: MESSAGE_TYPES[b[0]] ?? `Unknown (${b[0]})`,
        sequence: ((b[1] << 24) | (b[2] << 16) | (b[3] << 8) | b[4]) >>> 0,
    }
}
