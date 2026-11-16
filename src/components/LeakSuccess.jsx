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

export default function LeakSuccess({pageItems,results,handleBack,handleRefresh}){
    const STATUS_MAP = {
        0: 'Normal (No Leaks)',
        1: 'Leak Detected',
        2: 'Cable Disconnection',
        3: 'Anomaly',
    };

    const chartData = pageItems
    .map((res, i) => {
        const payloadLast = res.payload?.split(":")[res.payload.split(":").length - 1] || "";
        const sequenceNumber = parseInt(payloadLast?.slice(17, -20), 16) || 0;
        const devAddr = parseInt(payloadLast?.slice(25, -18), 16) || 0;
        const statusVal = parseInt(payloadLast?.slice(27, -16), 16);
        const leakPosRaw = parseInt(payloadLast?.slice(29, -12), 16);
        const wireResRaw = parseInt(payloadLast?.slice(33, -8), 16);
        const wireUnitResRaw = parseInt(payloadLast?.slice(37, -4), 16);
        const wireUnitRes = wireUnitResRaw / 10.0;
        let statusCode = 3; // default -> Anomaly
        if (statusVal === 0) statusCode = 0;
        else if (statusVal === 2) statusCode = 1;
        else if (statusVal === 1) statusCode = 2;
        const leakPos = statusCode === 1 || statusCode === 3 ? leakPosRaw / wireUnitRes : 0;
        const cableLength = wireResRaw / wireUnitRes;

        return {
            datetime: new Date(res.created_at).toLocaleString(),
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
            time: new Date(res.created_at).toLocaleTimeString(),
            seq: sequenceNumber,
            site: res.site_name,
            devAddr,
            statusCode,
            leakPos,
            wireUnitRes,
            cableLength,
            sensor_id: res.sensor_id,
            gateway_id: res.gateway_id,
        };
    })

    const TOOLTIP_FIELDS = [
        { key: "datetime", bold: true },
        { key: "sensor_id", label: "Sensor ID" },
        { key: "gateway_id", label: "Gateway ID" },
        { key: "site", label: "Site" },
        { key: "seq", label: "Sequence Number" },
        { key: "devAddr", label: "Device Address" },
        {
            key: "wireUnitRes",
            label: "Cable Resistance",
            format: (v, p) => p.statusCode === 2 ? "Disconnected" : p.statusCode === 1 ? "Leak Detected" : v.toFixed(2) + " Ω/m",
        },
        {
            key: "cableLength",
            label: "Cable Length",
            format: (v, p) => p.statusCode === 2 ? "Disconnected" : v.toFixed(2) + " m",
        },
        { key: "statusCode", label: "Leak Status", format: (v) => STATUS_MAP[v] ?? "Unknown" },
        {
            key: "leakPos",
            label: "Leak Position",
            format: (v, p) => p.statusCode === 2 ? "Disconnected" : v > 0 ? v.toFixed(2) + " m" : "No Leaks",
        },
        {
            key: "statusCode",
            label: "Wire Connection Status",
            format: (v) => v === 2 ? "Disconnected" : "Connected",
        },
    ]

    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Leak Sensor Data</h1>
            <RefreshBack results={results} handleBack={handleBack} handleRefresh={handleRefresh}/>
            {/* Chart: responsive container that adapts on mobile */}
            <div className="w-full md:w-4/5 h-64 md:h-96 mx-auto px-4 md:px-0">
            <ResponsiveContainer width="105%" height="105%">
                <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="idx" tickFormatter={(i) => chartData[i]?.time} tick={{ fontSize: 15 }} tickMargin={5}/>
                <YAxis yAxisId="left" orientation="left" tick={{ fontSize: 15 }} tickFormatter={(v) => v} />
                <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 3]}
                    tick={{ fontSize: 15 }}
                    ticks={[0,1,2,3]}
                    tickFormatter={(v) => STATUS_MAP[v]}
                    allowDecimals={false}
                    width={140}
                />
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={TOOLTIP_FIELDS} />} />
                <Legend wrapperStyle={{ marginTop: '20px' }} itemSorter={() => 0}/>
                <Line type="monotone" dataKey="seq" name="Sequence Number" stroke="#FFFF00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="stepAfter" dataKey="statusCode" name="Leak Status" stroke="#EE4035" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="leakPos" name="Leak Position" stroke="#38761D" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="cableLength" name="Cable Length (m)" stroke="#3182CE" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res) => {
                    const sequenceNumber = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(17, -20),16) || '';
                    const devAddr = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(25, -18),16) || '';
                    const statusVal = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(27, -16),16);
                    const leakPosRaw = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(29, -12),16);
                    const wireResRaw = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(33, -8),16);
                    const wireUnitResRaw = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(37, -4),16);
                    const wireUnitRes = wireUnitResRaw / 10.0;
                    let statusCode = 3; // default -> Anomaly
                    if (statusVal === 0) statusCode = 0;
                    else if (statusVal === 2) statusCode = 1;
                    else if (statusVal === 1) statusCode = 2;
                    const leakPos = statusCode === 1 || statusCode === 3 ? leakPosRaw / wireUnitRes : 0;
                    const cableLength = wireResRaw / wireUnitRes;
                    const statusMsg = STATUS_MAP[statusCode];

                    return (
                        <div key={res.id} className="flex flex-col justify-center border-2 gap-2 p-3 md:p-2 text-center w-full rounded-md text-sm md:text-xl">
                            <p><span className="font-bold">Sensor ID:</span> {res.sensor_id}</p>
                            <p><span className="font-bold">Gateway ID:</span> {res.gateway_id}</p>
                            <p><span className="font-bold">Created At:</span> {new Date(res.created_at).toLocaleString()}</p>
                            <p><span className="font-bold">Updated At:</span> {new Date(res.updated_at).toLocaleString()}</p>
                            <p><span className="font-bold">Site:</span> {res.site_name} (ID: {res.site_id})</p>
                            <p><span className="font-bold">Sequence Number:</span> {sequenceNumber}</p>
                            <p><span className="font-bold">Device Address:</span> {devAddr}</p>
                            <p><span className="font-bold">Cable Resistance:</span> {statusCode === 2 || statusCode === 3 ? "Disconnected" : statusCode === 1 ? "Leak Detected" : wireUnitRes.toFixed(2) + " Ω/m"}</p>
                            <p><span className="font-bold">Cable Length:</span> {statusCode === 2 || statusCode === 3 ? "Disconnected" : cableLength.toFixed(2) + " m"}</p>
                            <p><span className="font-bold">Leak Status:</span> {statusMsg}</p>
                            <p><span className="font-bold">Leak Position:</span> {statusCode === 2 ? "Disconnected" : leakPos > 0 ? leakPos.toFixed(2) + " m" : "No Leaks"}</p>
                            <p><span className="font-bold">Wire Connection Status:</span> {statusCode === 2 || statusCode === 3 ? "Disconnected" : "Connected"}</p>
                        </div>
                    )
                })}
            </div>
        </>
    )
}