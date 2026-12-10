// DWT Sensor (LoRaWAN mode) uplink decoding. Mirrors the TTN Uplink Payload Formatter for the
// DWT Sensor (fPort 1) - keep in sync with that formatter and with set_payload() in the firmware.
//   Version 0x02 (5 bytes): version, High status, Low status, alert type, condition
//   Version 0x01 (4 bytes): the same without the condition, from earlier firmware;
//                           the condition is worked out from the two statuses

const LEVEL = { 0x00: "Normal", 0xff: "Abnormal" }
const ALERT = { 0x00: "Anomaly", 0x01: "Cleared", 0xff: "Heartbeat" }
export const CONDITION = {
    0x00: "Normal",
    0x01: "Too High", // High abnormal: both floats triggered
    0x02: "Too Low",  // Low abnormal: neither float triggered
    0x03: "Anomaly",  // both abnormal: the High float triggered while the Low float isn't (a sensor fault)
}
const LENGTH = { 0x01: 4, 0x02: 5 } // payload length per version

// Same output shape as the TTN formatter's `data`, or null for an unknown version / wrong length.
function decodeDwtBytes(b) {
    const version = b.length ? b[0] : null
    if (!(version in LENGTH) || b.length !== LENGTH[version]) return null
    const high = b[1] === 0xff
    const low = b[2] === 0xff
    const condition = version >= 0x02 ? b[4] : high && low ? 0x03 : high ? 0x01 : low ? 0x02 : 0x00
    return {
        payloadVersion: version,
        highSensor: LEVEL[b[1]] || "Unknown (" + b[1] + ")",
        lowSensor: LEVEL[b[2]] || "Unknown (" + b[2] + ")",
        alert: ALERT[b[3]] || "Unknown (" + b[3] + ")",
        alertCode: b[3],
        condition: CONDITION[condition] || "Unknown (" + condition + ")",
        conditionCode: condition,
    }
}

// Decoded DWT data for one LoRaWAN record. Uses TTN's decoded_payload when the formatter is
// installed, otherwise decodes frm_payload (base64) here. Returns null for uplinks without a
// DWT payload (e.g. MAC-only uplinks with no frm_payload) so they can be filtered out.
export function getDwtUplink(res) {
    const uplink = res.payload?.uplink_message
    if (!uplink) return null
    if (uplink.decoded_payload?.conditionCode !== undefined) return uplink.decoded_payload
    if (!uplink.frm_payload) return null
    try {
        return decodeDwtBytes(Uint8Array.from(atob(uplink.frm_payload), (c) => c.charCodeAt(0)))
    } catch {
        return null
    }
}
