// Reading one record from the LoRaWAN endpoint (VITE_LORAWAN_URL = .../sensor-data?dev_eui=).
// The backend stores each TTN uplink as a flat record:
//   { id, dev_eui, timestamp (Unix seconds), f_cnt, f_port, frm_payload_hex,
//     decoded_payload (TTN's payload formatter output, or null), decoded,
//     gateways: [{ eui, rssi, snr }], site_name, site_id }
// Every LoRaWAN view and decoder reads records through here, so a change to that shape only
// needs fixing in this file.

// The fields every LoRaWAN view shows, whatever the sensor.
export function lorawanMeta(res) {
    const gw = res.gateways?.[0]
    const at = new Date(res.timestamp * 1000)
    return {
        devEui: res.dev_eui ?? "",
        seq: res.f_cnt ?? 0,
        gatewayEui: gw?.eui,
        signal: gw ? `${gw.rssi} dBm RSSI / ${gw.snr} dB SNR` : undefined,
        site: res.site_name,
        time: at.toLocaleTimeString(),
        datetime: at.toLocaleString(),
    }
}

// The uplink's payload bytes, or null for an uplink without one (e.g. MAC-only).
export function payloadBytes(res) {
    const hex = res.frm_payload_hex
    if (typeof hex !== "string" || hex.length === 0 || hex.length % 2 || /[^0-9a-f]/i.test(hex)) return null
    return Uint8Array.from(hex.match(/../g), (h) => parseInt(h, 16))
}
