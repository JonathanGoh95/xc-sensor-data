// Leak Sensor (LoRaWAN mode) uplink decoding. Mirrors the TTN Uplink Payload Formatter for the
// Leak Sensor - keep in sync with that formatter and with sendUplink() / MsgType in the firmware.
//
// Payload (big-endian), 9 bytes:
//   [0]    message type
//   [1]    Alarm Relay's MODBUS address
//   [2]    equipment status: 00 normal, 01 cable disconnection, 02 leak, 03 both
//   [3..4] leak position RAW (divide by the unit resistance for meters)
//   [5..6] cable resistance RAW (divide by the unit resistance for the cable length in meters)
//   [7..8] unit cable resistance, ohm/m x 10

const EXPECTED_LEN = 9
const MSG_TYPES = { 0: "boot", 1: "heartbeat", 2: "alert", 3: "cleared", 4: "manual" }
const STATUSES = { 0: "normal", 1: "cable_disconnection", 2: "leak", 3: "leak_and_disconnection" }

// Same output shape as the TTN formatter's `data`, or null if the payload isn't 9 bytes.
function decodeLeakBytes(b) {
    if (b.length !== EXPECTED_LEN) return null
    const u16 = (i) => (b[i] << 8) | b[i + 1]
    const status = b[2]
    const unitResistance = u16(7) / 10
    const leak = status === 2 || status === 3
    const meters = (raw) => (unitResistance > 0 ? Math.round((raw / unitResistance) * 10) / 10 : null)
    return {
        msg_type: MSG_TYPES[b[0]] !== undefined ? MSG_TYPES[b[0]] : b[0],
        relay_address: b[1],
        status: STATUSES[status] !== undefined ? STATUSES[status] : status,
        status_code: status,
        leak_detected: leak,
        cable_disconnected: status === 1 || status === 3,
        leak_position_m: leak ? meters(u16(3)) : null,
        cable_length_m: meters(u16(5)),
        unit_resistance_ohm_m: unitResistance,
        leak_position_raw: u16(3),
        cable_resistance_raw: u16(5),
    }
}

// Decoded leak data for one LoRaWAN record. Uses TTN's decoded_payload when the formatter is
// installed, otherwise decodes frm_payload (base64) here. Returns null for uplinks without a
// leak payload (e.g. MAC-only uplinks with no frm_payload) so they can be filtered out.
export function getLeakUplink(res) {
    const uplink = res.payload?.uplink_message
    if (!uplink) return null
    if (uplink.decoded_payload?.status_code !== undefined) return uplink.decoded_payload
    if (!uplink.frm_payload) return null
    try {
        return decodeLeakBytes(Uint8Array.from(atob(uplink.frm_payload), (c) => c.charCodeAt(0)))
    } catch {
        return null
    }
}
