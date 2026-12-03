import RefreshBack from "./RefreshBack";
import ChartTooltip from "./ChartTooltip";
import {
    ResponsiveContainer,
    ComposedChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
} from "recharts";

// Decoder for the XC Energy Monitor's LoRa (point-to-point) frames, as built by the
// Energy-Monitor-Heltec-KinCony-ESP32 firmware (src/legacypayload.h, src/heartbeat.h,
// src/selfreport.h).
// The gateway forwards each packet as hex in payload_raw. All fields are big-endian;
// offsets below are hex-character positions.
//
// Meter frame, 94 hex chars (one packet per meter, after each read cycle):
//   [0:16]  device ID (000E00000000 + Device ID)   [16:24] sequence number
//   [24:26] Modbus slave ID                        [26:28] length (0x28)
//   [28:40] current L1-L3 (x10, A)                 [40:52] voltage L1-L3 (x10, V)
//   [52:64] apparent power L1-L3 (x10, VA)         [64:68] power factor (x100)
//   [68:76] import energy (uint32, x100, kWh)      [76:78] XOR of [0:76]
//   [78:94] self-report: E1 01 phases type index count mask XOR
//
// Heartbeat, 52 hex chars (only after an hour with no meter frames, or a test packet):
//   [0:16]  device ID   [16:24] sequence number   [24:26] marker (0xE2)
//   [26:42] self-report: E1 01 00 00 00 count mask XOR
//   [42:44] RSSI (99 = no modem)   [44:48] uptime (min)   [48:50] reboot count
//   [50:52] XOR of [0:50]

const METER_HEX_LEN = 94;
const HEARTBEAT_HEX_LEN = 52;

// Mirrors MeterType in the firmware's src/meters.h.
const METER_MODELS = ["Socomec M13", "Socomec M33", "Wago MID", "DIRIS C-31"];

// One line colour per meter (up to MAX_METERS = 8 on the bus).
const METER_COLOURS = ["#3182CE", "#E53E3E", "#38A169", "#9532A8", "#DD6B20", "#319795", "#D53F8C", "#718096"];

const u8 = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
const u16 = (hex, i) => parseInt(hex.slice(i, i + 4), 16);
const u32 = (hex, i) => parseInt(hex.slice(i, i + 8), 16);

// True when the byte at hex[to] is the XOR of the bytes in hex[from:to].
function xorMatches(hex, from, to) {
    let x = 0;
    for (let i = from; i < to; i += 2) x ^= u8(hex, i);
    return x === u8(hex, to);
}

// Meters are numbered from 1; bit i of the mask is meter i+1.
function onlineText(count, mask) {
    const offline = [];
    for (let i = 0; i < count; i++) if (!((mask >> i) & 1)) offline.push(i + 1);
    const online = count - offline.length;
    return offline.length ? `${online} of ${count} (offline: ${offline.join(", ")})` : `${online} of ${count}`;
}

function formatUptime(minutes) {
    const d = Math.floor(minutes / 1440);
    const h = Math.floor((minutes % 1440) / 60);
    const m = minutes % 60;
    return d ? `${d}d ${h}h ${m}m` : h ? `${h}h ${m}m` : `${m}m`;
}

// Single-phase meters (phases = 1) send 0 for L2/L3, so only L1 is shown for them.
function phaseText(values, phases, unit) {
    return (phases === 1 ? values.slice(0, 1) : values).map((v) => `${v} ${unit}`).join(" / ");
}

// Shared by chartData and the per-item card list below so the decoding only lives in one place.
function parseEnergyReading(res) {
    const hex = typeof res.payload_raw === "string" ? res.payload_raw.toUpperCase() : "";
    const base = {
        sensor_id: res.sensor_id,
        gateway_id: res.gateway_id,
        site: res.site_name,
        seq: u32(hex, 16) || 0,
    };

    if (hex.length === METER_HEX_LEN) {
        const phases = u8(hex, 82);
        const meterType = u8(hex, 84);
        const slaveId = u8(hex, 24);
        const slaveIndex = u8(hex, 86);
        const meterCount = u8(hex, 88);
        const current = [28, 32, 36].map((i) => u16(hex, i) / 10);
        const voltage = [40, 44, 48].map((i) => u16(hex, i) / 10);
        const apparent = [52, 56, 60].map((i) => u16(hex, i) / 10);
        return {
            ...base,
            frame: "meter",
            frameLabel: "Meter Reading",
            valid: xorMatches(hex, 0, 76) && hex.slice(78, 82) === "E101" && xorMatches(hex, 78, 92),
            slaveId,
            meterLabel: `${METER_MODELS[meterType] ?? `Unknown (type ${meterType})`}, Slave ${slaveId} (meter ${slaveIndex} of ${meterCount})`,
            phases,
            currentText: phaseText(current, phases, "A"),
            voltageText: phaseText(voltage, phases, "V"),
            apparentText: phaseText(apparent, phases, "VA"),
            pf: u16(hex, 64) / 100,
            kwh: u32(hex, 68) / 100,
            online: onlineText(meterCount, u8(hex, 90)),
        };
    }

    if (hex.length === HEARTBEAT_HEX_LEN) {
        const rssi = u8(hex, 42);
        return {
            ...base,
            frame: "heartbeat",
            frameLabel: "Heartbeat",
            valid: hex.slice(24, 30) === "E2E101" && xorMatches(hex, 26, 40) && xorMatches(hex, 0, 50),
            online: onlineText(u8(hex, 36), u8(hex, 38)),
            rssi: rssi === 99 ? "N/A (LoRa, no modem)" : rssi,
            uptime: formatUptime(u16(hex, 44)),
            reboots: u8(hex, 48),
        };
    }

    return {
        ...base,
        frame: "unknown",
        frameLabel: hex ? `Unrecognised (${hex.length} hex chars)` : "No payload",
        valid: false,
    };
}

// Fields that only one frame type carries show as "-" on the other.
const show = (v) => v ?? "-";

export default function EnergySuccess({pageItems,results,handleBack,handleRefresh}){
    const chartData = pageItems
    .map((res, i) => {
        const reading = parseEnergyReading(res);
        return {
            ...reading,
            // One energy series per meter (keyed by Modbus slave ID), since each packet carries
            // a single meter's reading and the meters' totals aren't comparable with each other.
            ...(reading.frame === "meter" ? { [`kwh_${reading.slaveId}`]: reading.kwh } : {}),
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
            time: new Date(res.created_at).toLocaleTimeString(),
            datetime: new Date(res.created_at).toLocaleString(),
        };
    })

    const slaveIds = [...new Set(chartData.filter((d) => d.frame === "meter").map((d) => d.slaveId))].sort((a, b) => a - b);

    const TOOLTIP_FIELDS = [
        { key: "datetime", bold: true },
        { key: "sensor_id", label: "Sensor ID" },
        { key: "gateway_id", label: "Gateway ID" },
        { key: "site", label: "Site" },
        { key: "seq", label: "Sequence Number" },
        { key: "frameLabel", label: "Frame" },
        { key: "meterLabel", label: "Meter", format: show },
        { key: "kwh", label: "Energy (kWh)", format: show },
        { key: "currentText", label: "Current", format: show },
        { key: "voltageText", label: "Voltage", format: show },
        { key: "apparentText", label: "Apparent Power", format: show },
        { key: "pf", label: "Power Factor", format: show },
        { key: "online", label: "Meters Online", format: show },
        { key: "uptime", label: "Uptime", format: show },
        { key: "reboots", label: "Reboot Count", format: show },
    ]

    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Energy Monitor Data</h1>
            <RefreshBack results={results} handleBack={handleBack} handleRefresh={handleRefresh}/>
            {/* Chart: responsive container that adapts on mobile */}
            <div className="w-full md:w-4/5 h-64 md:h-96 mx-auto px-4 md:px-0">
            <ResponsiveContainer width="105%" height="105%">
                <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="idx" tickFormatter={(i) => chartData[i]?.time} tick={{ fontSize: 15 }} tickMargin={5}/>
                {/* Left axis for sequence numbers, right axis for energy */}
                <YAxis yAxisId="left" orientation="left" tick={{ fontSize: 15 }} tickFormatter={(v) => v} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 15 }} tickFormatter={(v) => v} width={80} domain={["auto", "auto"]}/>
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={TOOLTIP_FIELDS} />} />
                <Legend wrapperStyle={{ marginTop: '20px' }} />
                <Line type="monotone" dataKey="seq" name="Sequence Number" stroke="#FFFF00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                {slaveIds.map((id, n) => (
                    <Line
                        key={id}
                        type="monotone"
                        dataKey={`kwh_${id}`}
                        name={`Slave ${id} Energy (kWh)`}
                        stroke={METER_COLOURS[n % METER_COLOURS.length]}
                        yAxisId="right"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        connectNulls // bridge the other meters' packets and heartbeats in between
                    />
                ))}
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res) => {
                    const r = parseEnergyReading(res);
                    return (
                        <div key={res.id} className="flex flex-col justify-center border-2 gap-2 p-3 md:p-2 text-center w-full rounded-md text-sm md:text-xl">
                            <p><span className="font-bold">Sensor ID:</span> {res.sensor_id}</p>
                            <p><span className="font-bold">Gateway ID:</span> {res.gateway_id}</p>
                            <p><span className="font-bold">Created At:</span> {new Date(res.created_at).toLocaleString()}</p>
                            <p><span className="font-bold">Updated At:</span> {new Date(res.updated_at).toLocaleString()}</p>
                            <p><span className="font-bold">Site:</span> {res.site_name} (ID: {res.site_id})</p>
                            <p><span className="font-bold">Sequence Number:</span> {r.seq}</p>
                            <p><span className="font-bold">Frame:</span> {r.frameLabel}</p>
                            {r.frame === "meter" && (
                                <>
                                    <p><span className="font-bold">Meter:</span> {r.meterLabel}</p>
                                    <p><span className="font-bold">Energy:</span> {r.kwh} kWh</p>
                                    <p><span className="font-bold">Current:</span> {r.currentText}</p>
                                    <p><span className="font-bold">Voltage:</span> {r.voltageText}</p>
                                    <p><span className="font-bold">Apparent Power:</span> {r.apparentText}</p>
                                    <p><span className="font-bold">Power Factor:</span> {r.pf}</p>
                                </>
                            )}
                            {r.frame === "heartbeat" && (
                                <>
                                    <p><span className="font-bold">Uptime:</span> {r.uptime}</p>
                                    <p><span className="font-bold">Reboot Count:</span> {r.reboots}</p>
                                    <p><span className="font-bold">Signal (RSSI):</span> {r.rssi}</p>
                                </>
                            )}
                            {r.frame !== "unknown" && <p><span className="font-bold">Meters Online:</span> {r.online}</p>}
                            {r.frame !== "unknown" && <p><span className="font-bold">Checksum:</span> {r.valid ? "OK" : "Failed"}</p>}
                        </div>
                    )
                })}
            </div>
        </>
    )
}
