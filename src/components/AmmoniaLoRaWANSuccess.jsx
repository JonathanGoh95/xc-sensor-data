import RefreshBack from "./RefreshBack";
import ChartTooltip from "./ChartTooltip";
import { getAmmoniaUplink } from "../config/ammoniaLoRaWAN";
import { lorawanMeta, DATA_RATE_FIELDS } from "../config/lorawanRecord";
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

const EVENT_LABELS = { reading: "Reading", startup: "Startup" };

// The [label, value] rows for each type of uplink, used by both the tooltip and the cards.
function detailRows(a) {
    if (a.event === "reading") return [
        ["Ammonia Value", `${a.ammoniaPpm} ppm${a.clamped ? " (at or above the maximum)" : ""}`],
        ["Testing Status", a.testMode ? "Testing" : "Normal"],
    ];
    return [
        ["Firmware Version", a.firmwareVersion],
        ["Restart Reason", a.resetReason ?? "Not reported"],
    ];
}

export default function AmmoniaLoRaWANSuccess({pageItems,results,handleBack,handleRefresh}){
    const chartData = pageItems
    .map((res, i) => {
        const a = getAmmoniaUplink(res);
        const reading = a.event === "reading";
        return {
            ...lorawanMeta(res),
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
            event: a.event,
            ammoniaPpm: reading ? a.ammoniaPpm : null,
            testCode: reading ? (a.testMode ? 1 : 0) : null,
            details: detailRows(a),
        };
    })

    const TOOLTIP_FIELDS = [
        { key: "datetime", bold: true },
        { key: "devEui", label: "Sensor ID" },
        { key: "gatewayEui", label: "Gateway EUI" },
        { key: "signal", label: "Signal" },
        ...DATA_RATE_FIELDS,
        { key: "site", label: "Site" },
        { key: "seq", label: "Sequence Number" },
        { key: "event", label: "Message Type", format: (v) => EVENT_LABELS[v] },
    ]

    // The rows after the common ones depend on the hovered point's type of uplink
    const tooltipFields = (point) => [
        ...TOOLTIP_FIELDS,
        ...(point?.details ?? []).map(([label, value]) => ({ key: "details", label, format: () => value })),
    ]

    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Ammonia Sensor (LoRaWAN) Data</h1>
            <RefreshBack results={results} handleBack={handleBack} handleRefresh={handleRefresh}/>
            {/* Chart: responsive container that adapts on mobile */}
            <div className="w-full md:w-4/5 h-64 md:h-96 mx-auto px-4 md:px-0">
            <ResponsiveContainer width="105%" height="105%">
                <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="idx" tickFormatter={(i) => chartData[i]?.time} tick={{ fontSize: 15 }} tickMargin={5}/>
                {/* Left axis for sequence numbers and ppm */}
                <YAxis yAxisId="left" orientation="left" tick={{ fontSize: 15 }} tickFormatter={(v) => v} />
                <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 1]}
                    tick={{ fontSize: 16 }}
                    ticks={[0,1]}
                    tickFormatter={(v) => v === 0 ? 'Normal' : 'Testing'}
                    allowDecimals={false}
                    width={70}
                />
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={tooltipFields(p.payload?.[0]?.payload)} />} />
                <Legend wrapperStyle={{ marginTop: '20px' }} itemSorter={() => 0}/>
                <Line type="monotone" dataKey="seq" name="Sequence Number" stroke="#FFFF00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                {/* Startups carry no reading, so these lines bridge them */}
                <Line type="monotone" dataKey="ammoniaPpm" name="Ammonia Value (ppm)" stroke="#3182CE" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                <Line type="stepAfter" dataKey="testCode" name="Testing Status" stroke="#E53E3E" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res) => {
                    const a = getAmmoniaUplink(res);
                    const m = lorawanMeta(res);
                    return (
                        <div key={res.id} className="flex flex-col justify-center border-2 gap-2 p-3 md:p-2 text-center w-full rounded-md text-sm md:text-xl">
                            <p><span className="font-bold">Sensor ID:</span> {m.devEui}</p>
                            <p><span className="font-bold">Gateway EUI:</span> {m.gatewayEui}</p>
                            <p><span className="font-bold">Signal:</span> {m.signal}</p>
                            <p><span className="font-bold">Spreading Factor:</span> {m.spreadingFactor}</p>
                            <p><span className="font-bold">Coding Rate:</span> {m.codingRate}</p>
                            <p><span className="font-bold">Site:</span> {m.site}</p>
                            <p><span className="font-bold">Received At:</span> {m.datetime}</p>
                            <p><span className="font-bold">Sequence Number:</span> {m.seq}</p>
                            <p><span className="font-bold">Message Type:</span> {EVENT_LABELS[a.event]}</p>
                            {detailRows(a).map(([label, value]) => (
                                <p key={label}><span className="font-bold">{label}:</span> {value}</p>
                            ))}
                        </div>
                    )
                })}
            </div>
        </>
    )
}
