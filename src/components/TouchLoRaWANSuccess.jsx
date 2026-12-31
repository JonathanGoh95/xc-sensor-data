import RefreshBack from "./RefreshBack";
import ChartTooltip from "./ChartTooltip";
import { getTouchUplink } from "../config/touchLoRaWAN";
import { panelFor } from "../config/touchTemplates";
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

// Legend display order, independent of the <Line> draw order (which controls z-stacking instead).
const LEGEND_ORDER = ['Sequence Number', 'Rating', 'Rating (Template 1)', 'Rating (Template 2 & 3)', 'Fault Status', 'Fault Status (Template 1)'];

const EVENT_LABELS = { press: "Press", startup: "Startup", heartbeat: "Heartbeat", test: "Test", unknown: "Unknown" };

const RATING_TICKS = [0, 1, 2, 3, 4, 5];

function formatUptime(minutes) {
    const d = Math.floor(minutes / 1440);
    const h = Math.floor((minutes % 1440) / 60);
    const m = minutes % 60;
    return d ? `${d}d ${h}h ${m}m` : h ? `${h}h ${m}m` : `${m}m`;
}

// The rows of a press as one template reads it: only Templates 2 and 3 have items, and 3 has no faults
// Items and faults without a name in touchTemplates.js are shown as their numbers.
function readingRows({ item, rating, faults }, panel) {
    const itemEntry = panel?.items?.[item];
    const faultNames = itemEntry?.faults ?? panel?.faults ?? [];
    return [
        ...(item !== undefined ? [["Item", itemEntry?.name ?? item]] : []),
        ["Rating", rating],
        ...(faults ? [["Faults", faults.map((n) => faultNames[n - 1] || n).join(", ") || "None"]] : []),
    ];
}
const readingText = (reading) => readingRows(reading).map(([label, value]) => `${label}: ${value}`).join(" | ");

// The [label, value] rows for each type of uplink, used by both the tooltip and the cards.
// Without a `panel` (not in touchTemplates.js), a press shows what every template reads.
function detailRows(t, panel) {
    if (t.event === "press") return panel ? readingRows(t[`template${panel.template}`], panel) : [
        ["Legacy / Template 1", readingText(t.template1)],
        ["Template 2", readingText(t.template2)],
        ["Template 3", readingText(t.template3)],
    ];
    if (t.event === "unknown") return [["Warning", t.warning]];
    // A heartbeat sent as a rating of 0 has no details
    if (t.event === "heartbeat") return t.uptimeMinutes === undefined ? [] : [
        ["Uptime", formatUptime(t.uptimeMinutes)],
        ["Firmware Version", t.firmwareVersion],
    ];
    if (t.event === "test") return [["Time on the Pi", new Date(t.piTime * 1000).toLocaleString()]];
    // Startup: early firmware sends only its version, and a power-on has no details from before it
    return [
        ["Firmware Version", t.firmwareVersion],
        ["Restart Reason", t.resetReason ?? "Not reported"],
        ...(t.lowestSupplyMillivolts ? [["Lowest Supply Voltage", `${t.lowestSupplyMillivolts} mV`]] : []),
        ...(t.lowestFreeStackBytes !== undefined ? [["Lowest Free Memory", `${t.lowestFreeStackBytes} bytes`]] : []),
        ...(t.lastStep ? [["Before Restart", t.wasTransmitting ? `${t.lastStep} (while transmitting)` : t.lastStep]] : []),
    ];
}

// Red and larger for a press with faults, green for one without; none on the other uplinks.
function FaultDot({ cx, cy, payload }) {
    if (payload.event !== "press" || cx == null || cy == null) return null;
    return <circle cx={cx} cy={cy} r={payload.hasFaults ? 8 : 6.5} fill={payload.hasFaults ? "#f44336" : "#4caf50"} />;
}

export default function TouchLoRaWANSuccess({pageItems,results,handleBack,handleRefresh}){
    const panel = panelFor(pageItems[0]?.dev_eui); // every record is from the panel searched for
    const template = panel?.template;
    const chartData = pageItems
    .map((res, i) => {
        const t = getTouchUplink(res);
        const reading = t[`template${template ?? 1}`];
        return {
            ...lorawanMeta(res),
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
            event: t.event,
            rating: reading?.rating ?? null,
            itemRating: t.template2?.rating ?? null, // Template 3 reads the same rating
            hasFaults: reading?.faults?.length > 0,
            details: detailRows(t, panel),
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
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Toilet Panel (Touchscreen) (LoRaWAN) Data</h1>
            <RefreshBack results={results} handleBack={handleBack} handleRefresh={handleRefresh}/>
            {/* Chart: responsive container that adapts on mobile */}
            <div className="w-full md:w-4/5 h-64 md:h-96 mx-auto px-4 md:px-0">
            <ResponsiveContainer width="105%" height="105%">
                <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="idx" tickFormatter={(i) => chartData[i]?.time} tick={{ fontSize: 15 }} tickMargin={5}/>
                {/* Left axis for sequence numbers */}
                <YAxis yAxisId="left" orientation="left" tick={{ fontSize: 15 }} tickFormatter={(v) => v} />
                <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 5]}
                    tick={{ fontSize: 15 }}
                    ticks={RATING_TICKS}
                    interval={0}
                />
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={tooltipFields(p.payload?.[0]?.payload)} />} />
                <Legend wrapperStyle={{ marginTop: '20px' }} itemSorter={(item) => LEGEND_ORDER.indexOf(item.value)}/>
                {/* Fault Status follows the sequence numbers, drawn first so their dots sit on top of its larger ones */}
                {template !== 3 && <Line type="monotone" dataKey="seq" name={template ? "Fault Status" : "Fault Status (Template 1)"} stroke="#38761D" yAxisId="left" dot={<FaultDot />} />}
                {/* Only presses carry a rating, so the lines bridge the other uplinks */}
                {!template && <Line type="stepAfter" dataKey="itemRating" name="Rating (Template 2 & 3)" stroke="#3B82F6" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} connectNulls />}
                <Line type="stepAfter" dataKey="rating" name={template ? "Rating" : "Rating (Template 1)"} stroke="#EE4B2B" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                <Line type="monotone" dataKey="seq" name="Sequence Number" stroke="#FFFF00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res) => {
                    const t = getTouchUplink(res);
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
                            <p><span className="font-bold">Message Type:</span> {EVENT_LABELS[t.event]}</p>
                            {detailRows(t, panel).map(([label, value]) => (
                                <p key={label}><span className="font-bold">{label}:</span> {value}</p>
                            ))}
                        </div>
                    )
                })}
            </div>
        </>
    )
}
