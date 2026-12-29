import RefreshBack from "./RefreshBack";
import ChartTooltip from "./ChartTooltip";
import { getEnergyUplink } from "../config/energyLoRaWAN";
import { lorawanMeta, DATA_RATE_FIELDS } from "../config/lorawanRecord";
import { energyUsage, monthlyTotals } from "../config/monthlyTotals";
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

// One line colour per meter (up to MAX_METERS = 8 on the bus).
const METER_COLOURS = ["#3182CE", "#E53E3E", "#38A169", "#9532A8", "#DD6B20", "#319795", "#D53F8C", "#718096"];

function onlineText(count, offline) {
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

// Shared by chartData and the per-item card list below so the formatting only lives in one place.
function parseEnergyReading(res) {
    const e = getEnergyUplink(res);
    const base = {
        ...lorawanMeta(res),
        online: onlineText(e.meter_count, e.offline_meters),
    };

    if (e.frame === "meter") {
        const model = e.meter_model === "Unknown" ? `Unknown (type ${e.meter_type})` : e.meter_model;
        return {
            ...base,
            frame: "meter",
            frameLabel: "Meter Reading",
            slaveId: e.slave_id,
            meterLabel: `${model}, Slave ${e.slave_id} (meter ${e.slave_index} of ${e.meter_count})`,
            currentText: phaseText(e.current_a, e.phases, "A"),
            voltageText: phaseText(e.voltage_v, e.phases, "V"),
            apparentText: phaseText(e.apparent_power_va, e.phases, "VA"),
            pf: e.power_factor,
            kwh: e.energy_kwh,
        };
    }

    return {
        ...base,
        frame: "heartbeat",
        frameLabel: "Heartbeat",
        uptime: formatUptime(e.uptime_min),
        reboots: e.reboot_count,
    };
}

// All of the monitor's meters count towards its monthly total.
function readMeter(res) {
    const e = getEnergyUplink(res);
    return e?.frame === "meter" ? { meter: e.slave_id, kwh: e.energy_kwh } : null;
}

// Fields that only one frame type carries show as "-" on the other.
const show = (v) => v ?? "-";

export default function EnergyLoRaWANSuccess({pageItems,results,handleBack,handleRefresh}){
    const chartData = pageItems
    .map((res, i) => {
        const reading = parseEnergyReading(res);
        return {
            ...reading,
            // One energy series per meter (keyed by Modbus slave ID), since each packet carries
            // a single meter's reading and the meters' totals aren't comparable with each other.
            ...(reading.frame === "meter" ? { [`kwh_${reading.slaveId}`]: reading.kwh } : {}),
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
        };
    })

    const monthlyTotal = monthlyTotals(results.data, pageItems, energyUsage(readMeter), "kWh");

    const slaveIds = [...new Set(chartData.filter((d) => d.frame === "meter").map((d) => d.slaveId))].sort((a, b) => a - b);

    const TOOLTIP_FIELDS = [
        { key: "datetime", bold: true },
        { key: "devEui", label: "Sensor ID" },
        { key: "gatewayEui", label: "Gateway EUI" },
        { key: "signal", label: "Signal" },
        ...DATA_RATE_FIELDS,
        { key: "site", label: "Site" },
        { key: "seq", label: "Sequence Number" },
        { key: "frameLabel", label: "Frame" },
        { key: "meterLabel", label: "Meter", format: show },
        { key: "kwh", label: "Energy (kWh)", format: show },
        { key: "currentText", label: "Current", format: show },
        { key: "voltageText", label: "Voltage", format: show },
        { key: "apparentText", label: "Apparent Power", format: show },
        { key: "pf", label: "Power Factor", format: show },
        { key: "online", label: "Meters Online" },
        { key: "uptime", label: "Uptime", format: show },
        { key: "reboots", label: "Reboot Count", format: show },
    ]

    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Energy Monitor (LoRaWAN) Data</h1>
            <RefreshBack results={results} handleBack={handleBack} handleRefresh={handleRefresh} monthlyTotal={monthlyTotal}/>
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
                            <p><span className="font-bold">Sensor ID:</span> {r.devEui}</p>
                            <p><span className="font-bold">Gateway EUI:</span> {r.gatewayEui}</p>
                            <p><span className="font-bold">Signal:</span> {r.signal}</p>
                            <p><span className="font-bold">Spreading Factor:</span> {r.spreadingFactor}</p>
                            <p><span className="font-bold">Coding Rate:</span> {r.codingRate}</p>
                            <p><span className="font-bold">Site:</span> {r.site}</p>
                            <p><span className="font-bold">Received At:</span> {r.datetime}</p>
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
                                </>
                            )}
                            <p><span className="font-bold">Meters Online:</span> {r.online}</p>
                        </div>
                    )
                })}
            </div>
        </>
    )
}
