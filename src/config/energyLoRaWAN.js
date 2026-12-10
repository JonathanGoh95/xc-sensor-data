// XC Energy Monitor (LoRaWAN build) uplink decoding. Mirrors decodeUplink() in the TTN Uplink
// Payload Formatter for the Energy Monitor - keep in sync with that formatter and with
// src/lorapayload.h in the firmware.
//
// FPort 1 - meter frame (30 bytes, big-endian):
//   [0] slave_id  [1..6] current L1-L3 x10  [7..12] voltage L1-L3 x10
//   [13..18] apparent power L1-L3 x10  [19..20] PF x100  [21..24] kWh x100
//   [25] phases  [26] meter_type  [27] slave_index (1-based)
//   [28] meter_count  [29] online_bitmask (bit i = meter i responding)
// FPort 2 - heartbeat (5 bytes):
//   [0] meter_count  [1] online_bitmask  [2..3] uptime_min  [4] reboot_cnt

const METER_TYPES = ["Socomec M13", "Socomec M33", "Wago MID", "DIRIS C-31"]

const u16 = (b, i) => (b[i] << 8) | b[i + 1]
const u32 = (b, i) => ((b[i] << 24) >>> 0) + ((b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3])

// Meters are numbered from 1; bit i of the mask is meter i+1.
function offlineMeters(count, mask) {
    const off = []
    for (let i = 0; i < count; i++) if (!((mask >> i) & 1)) off.push(i + 1)
    return off
}

// Same output shape as the TTN formatter's `data`, or null for an unknown FPort / wrong length.
function decodeEnergyBytes(b, fPort) {
    if (fPort === 1 && b.length === 30) {
        return {
            frame: "meter",
            slave_id: b[0],
            current_a: [u16(b, 1) / 10, u16(b, 3) / 10, u16(b, 5) / 10],
            voltage_v: [u16(b, 7) / 10, u16(b, 9) / 10, u16(b, 11) / 10],
            apparent_power_va: [u16(b, 13) / 10, u16(b, 15) / 10, u16(b, 17) / 10],
            power_factor: u16(b, 19) / 100,
            energy_kwh: u32(b, 21) / 100,
            phases: b[25],
            meter_type: b[26],
            meter_model: METER_TYPES[b[26]] || "Unknown",
            slave_index: b[27],
            meter_count: b[28],
            online_bitmask: b[29],
            offline_meters: offlineMeters(b[28], b[29]),
        }
    }
    if (fPort === 2 && b.length === 5) {
        return {
            frame: "heartbeat",
            meter_count: b[0],
            online_bitmask: b[1],
            offline_meters: offlineMeters(b[0], b[1]),
            uptime_min: u16(b, 2),
            reboot_count: b[4],
        }
    }
    return null
}

// Decoded Energy Monitor data for one LoRaWAN record. Uses TTN's decoded_payload when the
// formatter is installed, otherwise decodes frm_payload (base64) here. Returns null for uplinks
// without an Energy Monitor payload (e.g. MAC-only uplinks with no frm_payload) so they can be
// filtered out.
export function getEnergyUplink(res) {
    const uplink = res.payload?.uplink_message
    if (!uplink) return null
    if (uplink.decoded_payload?.frame !== undefined) return uplink.decoded_payload
    if (!uplink.frm_payload) return null
    try {
        return decodeEnergyBytes(Uint8Array.from(atob(uplink.frm_payload), (c) => c.charCodeAt(0)), uplink.f_port)
    } catch {
        return null
    }
}
