import RefreshBack from "./RefreshBack";
import ChartTooltip from "./ChartTooltip";
import { getTouchPacket } from "../config/touchLoRa";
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
const LEGEND_ORDER = ['Sequence Number', 'Rating', 'Fault Status'];

const EVENT_LABELS = { heartbeat: "Heartbeat", startup: "Startup", test: "Test" };

// Decodes the page's packets. Heartbeats without a sequence number get `lastSeq`: the number of the
// latest numbered packet received before them, which may be on an older page. `records` is every
// loaded record; both lists are newest first.
function decodePage(pageItems, records) {
    let lastSeq = null;
    for (let i = records.indexOf(pageItems.at(-1)) + 1; i < records.length && lastSeq === null; i++) {
        lastSeq = getTouchPacket(records[i]).seq;
    }
    return pageItems.map(getTouchPacket).reduceRight((packets, t) => {
        if (t.seq !== null) lastSeq = t.seq;
        packets.unshift(t.seq === null && t.event === "heartbeat" ? { ...t, lastSeq } : t);
        return packets;
    }, []);
}

const formatSeq = (t) => t.seq ?? (t.lastSeq == null ? "None" : `None (last: ${t.lastSeq})`);

// The [label, value] rows that depend on the packet, used by both the tooltip and the cards.
function detailRows(t) {
    if (t.event === "unknown") return [["Rating", `Anomaly (raw ${t.dataHex || "empty"})`]];
    if (t.event !== "rating") return [["Rating", EVENT_LABELS[t.event]]];
    return [
        ["Rating", t.rating],
        ["Fault Status", !t.faults ? `Unreadable (raw ${t.dataHex})` : t.faults.length ? t.faults.join(", ") : "No Faults Detected"],
        ...(t.testMode ? [["Mode", "Testing"]] : []),
    ];
}

export default function TouchSuccess({pageItems,results,handleBack,handleRefresh}){
    const RATING_MAP = {
        0: 'Heartbeat',
        1: '1',
        2: '2',
        3: '3',
        4: '4',
        5: '5',
        6: 'Anomaly'
    };

    const packets = decodePage(pageItems, results.data);

    const chartData = pageItems
    .map((res, i) => {
        const t = packets[i];
        return {
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
            time: new Date(res.created_at).toLocaleTimeString(),
            datetime: new Date(res.created_at).toLocaleString(),
            seq: t.seq ?? t.lastSeq ?? null, // plotted value: unnumbered heartbeats sit level with the packet before them
            seqText: formatSeq(t),
            sensor_id: res.sensor_id,
            gateway_id: res.gateway_id,
            site: res.site_name,
            // Startups and test payloads carry no rating, so the line bridges them
            rating: t.event === "rating" ? t.rating : t.event === "heartbeat" ? 0 : t.event === "unknown" ? 6 : null,
            hasFaults: t.faults?.length > 0,
            mode: t.testMode ? 'Testing' : t.event === "unknown" || t.faults === null ? 'Abnormal' : 'Operational',
            details: detailRows(t),
        };
    })

    const TOOLTIP_FIELDS = [
        { key: "datetime", bold: true },
        { key: "sensor_id", label: "Sensor ID" },
        { key: "gateway_id", label: "Gateway ID" },
        { key: "site", label: "Site" },
        { key: "seqText", label: "Sequence Number" },
    ]

    // The rows after the common ones depend on the hovered point's packet
    const tooltipFields = (point) => [
        ...TOOLTIP_FIELDS,
        ...(point?.details ?? []).map(([label, value]) => ({ key: "details", label, format: () => value })),
    ]

    const RenderCustomDot = (props) => {
    const { cx, cy, payload } = props;
    
    if (cx == null || cy == null) return null; // no sequence number
    const dotColor = payload.hasFaults ? '#f44336' : '#4caf50';
    const radius = payload.hasFaults ? 8 : 4; // Larger, so that it shows around the sequence number's dot

    return (
            <circle 
                cx={cx} 
                cy={cy} 
                r={radius} 
                fill={dotColor} 
                stroke="#fff" 
                strokeWidth={2} 
            />
        );
    };

    const RenderModeDot = (props) => {
    const { cx, cy, payload } = props;
    
    if (cx == null || cy == null) return null; // no sequence number
    // Define unique styling configurations for each mode status
    let dotColor = '#9e9e9e'; // Default grey
    let strokeColor = '#ffffff';
    let radius = 4;
    // let isDash = '0';

    switch (payload.mode) {
        case 'Operational':
            dotColor = '#4caf50'; // Green for normal running
            radius = 4;
            break;
        case 'Testing':
            dotColor = '#ff9800'; // Orange for diagnostic testing
            radius = 5;
            break;
        case 'Abnormal':
            dotColor = '#f44336'; // Red for anomalies and unreadable faults
            radius = 7;           // Larger visual priority anchor
            strokeColor = '#000000'; // Black border to draw attention
            break;
    }

    return (
        <circle 
            cx={cx} 
            cy={cy} 
            r={radius} 
            fill={dotColor} 
            stroke={strokeColor} 
            strokeWidth={2} 
        />
    );
};

    
    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Toilet Panel (Touchscreen) Data</h1>
            <RefreshBack results={results} handleBack={handleBack} handleRefresh={handleRefresh}/>
            {/* Chart: responsive container that adapts on mobile */}
            <div className="w-full md:w-4/5 h-64 md:h-96 mx-auto px-4 md:px-0">
            <ResponsiveContainer width="105%" height="105%">
                <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="idx" tickFormatter={(i) => chartData[i]?.time} tick={{ fontSize: 15 }} tickMargin={5}/>
                {/* Left axis for sequence numbers */}
                <YAxis yAxisId="left" orientation="left" tick={{ fontSize: 15 }} tickFormatter={(v) => v}/>
                <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 15 }}
                    ticks={[0,1,2,3,4,5,6]}
                    tickFormatter={(v) => RATING_MAP[v]}
                    width={80}
                    interval={0}
                />
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={tooltipFields(p.payload?.[0]?.payload)} />} />
                {/* itemSorter picks legend order independently of draw order below (Legend's
                    payload prop is ignored by Recharts - it always sources from internal state). */}
                <Legend
                    wrapperStyle={{ marginTop: '20px' }}
                    itemSorter={(item) => LEGEND_ORDER.indexOf(item.value)}
                />
                {/* Draw order (bottom to top): Fault Status, Rating, Sequence Number - so the
                    Sequence Number dots render on top since both it and Fault Status share dataKey="seq". */}
                <Line
                    type="monotone"
                    dataKey="seq"
                    name="Fault Status"
                    stroke="#38761D" // Base line stays a neutral green
                    connectNulls // Some packets have no sequence number to plot
                    dot={RenderCustomDot} // Dots turn green or red based on 'hasFaults'
                />
                <Line type="stepAfter" dataKey="rating" name="Rating" stroke="#EE4B2B" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                <Line
                    type="monotone"
                    dataKey="seq"
                    name="Sequence Number"
                    stroke="#FFFF00" // Clean base line color (e.g., Yellow)
                    strokeWidth={2}
                    connectNulls // Some packets have no sequence number to plot
                    dot={RenderModeDot} // Evaluates individually for every point array element
                    yAxisId="left"
                />
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res, i) => {
                    const t = packets[i];
                    return (
                        <div key={res.id} className="flex flex-col justify-center border-2 gap-2 p-3 md:p-2 text-center w-full rounded-md text-sm md:text-xl">
                            <p><span className="font-bold">Sensor ID:</span> {res.sensor_id}</p>
                            <p><span className="font-bold">Gateway ID:</span> {res.gateway_id}</p>
                            <p><span className="font-bold">Created At:</span> {new Date(res.created_at).toLocaleString()}</p>
                            <p><span className="font-bold">Updated At:</span> {new Date(res.updated_at).toLocaleString()}</p>
                            <p><span className="font-bold">Site:</span> {res.site_name} (ID: {res.site_id})</p>
                            <p><span className="font-bold">Sequence Number:</span> {formatSeq(t)}</p>
                            {detailRows(t).map(([label, value]) => (
                                <p key={label}><span className="font-bold">{label}:</span> {value}</p>
                            ))}
                        </div>
                    )
                })}
            </div>
        </>
    )
}