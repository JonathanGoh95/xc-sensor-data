import RefreshBack from "./RefreshBack";
import ChartTooltip from "./ChartTooltip";
import { waterUsage, monthlyTotals } from "../config/monthlyTotals";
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

// The packet's litres (x100, in the 4 bytes before the checksum), or null if it is damaged:
//   19 bytes: sensor ID (8), sequence number (4), mode, coefficient, litres (4), XOR checksum
//   18 bytes, older sensors: the same without the coefficient
function readLitres(res) {
    const b = (res.payload_raw?.match(/../g) ?? []).map((h) => parseInt(h, 16));
    if ((b.length !== 18 && b.length !== 19) || b.reduce((xor, v) => xor ^ v, 0) !== 0) return null;
    return parseInt(res.payload_raw.slice(-10, -2), 16) / 100;
}

export default function WaterflowSuccess({pageItems,results,handleBack,handleRefresh}){
    const STATUS_MAP = {
        0: 'Calibration',
        1: 'Normal',
        2: 'Anomaly',
    };
    
    const chartData = pageItems
    .map((res, i) => {
        const payloadLast = res.payload?.split(":")[res.payload.split(":").length - 1] || "";
        const sequenceNumber = parseInt(payloadLast?.slice(17, -16), 16) || 0;
        const calibModeRaw = parseInt(payloadLast?.slice(25, -14), 16) || 0;
        const calibCoef = parseFloat(parseInt(payloadLast?.slice(27, -12), 16) / 100) || 0;
        const numLitres = parseFloat(parseInt(payloadLast?.slice(29, -4), 16) / 100) || 0;
        let calibMode = 2; // Default: Anomaly
        if (calibModeRaw === 255) calibMode = 0;
        else if (calibModeRaw === 0) calibMode = 1;

        return {
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
            time: new Date(res.created_at).toLocaleTimeString(),
            datetime: new Date(res.created_at).toLocaleString(),
            seq: sequenceNumber,
            site: res.site_name,
            calibMode,
            calibCoef,
            numLitres,
            sensor_id: res.sensor_id,
            gateway_id: res.gateway_id,
        };
    })

    const monthlyTotal = monthlyTotals(results.data, pageItems, waterUsage(readLitres), "L");

    const TOOLTIP_FIELDS = [
        { key: "datetime", bold: true },
        { key: "sensor_id", label: "Sensor ID" },
        { key: "gateway_id", label: "Gateway ID" },
        { key: "site", label: "Site" },
        { key: "seq", label: "Sequence Number" },
        { key: "numLitres", label: "Number of Litres" },
        { key: "calibCoef", label: "Calibration Coefficient" },
        { key: "calibMode", label: "Status", format: (v) => STATUS_MAP[v] ?? "Unknown" },
    ]

    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Waterflow Sensor Data</h1>
            <RefreshBack results={results} handleBack={handleBack} handleRefresh={handleRefresh} monthlyTotal={monthlyTotal}/>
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
                    domain={[0, 2]}
                    tick={{ fontSize: 15 }}
                    ticks={[0,1,2]}
                    tickFormatter={(v) => STATUS_MAP[v]}
                    allowDecimals={false}
                    width={80}
                />
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={TOOLTIP_FIELDS} />} />
                <Legend wrapperStyle={{ marginTop: '20px' }} itemSorter={() => 0}/>
                <Line type="monotone" dataKey="seq" name="Sequence Number" stroke="#FFFF00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="calibCoef" name="Calibration Coefficient" stroke="#9532A8" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="numLitres" name="Number of Litres" stroke="#3182CE" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="stepAfter" dataKey="calibMode" name="Status" stroke="#FF0000" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res) => {
                    const payloadLast = res.payload?.split(":")[res.payload.split(":").length - 1] || "";
                    const sequenceNumber = parseInt(payloadLast?.slice(17, -16),16) || '';
                    const calibMode = parseInt(payloadLast?.slice(25, -14), 16) || 0;
                    const calibCoef = parseFloat(parseInt(payloadLast?.slice(27, -12), 16) / 100) || 0;
                    const numLitres = parseFloat(parseInt(payloadLast?.slice(29, -4), 16) / 100) || 0;
                    
                    let calibStatus = (calibMode === 255) ? "Calibration" : (calibMode === 0) ? "Normal" : "Anomaly";

                    return (
                        <div key={res.id} className="flex flex-col justify-center border-2 gap-2 p-3 md:p-2 text-center w-full rounded-md text-sm md:text-xl">
                            <p><span className="font-bold">Sensor ID:</span> {res.sensor_id}</p>
                            <p><span className="font-bold">Gateway ID:</span> {res.gateway_id}</p>
                            <p><span className="font-bold">Created At:</span> {new Date(res.created_at).toLocaleString()}</p>
                            <p><span className="font-bold">Updated At:</span> {new Date(res.updated_at).toLocaleString()}</p>
                            <p><span className="font-bold">Site:</span> {res.site_name} (ID: {res.site_id})</p>
                            <p><span className="font-bold">Sequence Number:</span> {sequenceNumber}</p>
                            <p><span className="font-bold">Number of Litres:</span> {numLitres}</p>
                            <p><span className="font-bold">Calibration Coefficient:</span> {calibCoef}</p>
                            <p><span className="font-bold">Status:</span> {calibStatus}</p>
                        </div>
                    )
                })}
            </div>
        </>
    )
}