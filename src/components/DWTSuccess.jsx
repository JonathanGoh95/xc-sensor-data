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

export default function DWTSuccess({pageItems,results,handleBack,handleRefresh}){
    const STATUS_MAP = {
        0: 'Too Low',
        1: 'Heartbeat',
        2: 'Too High',
        3: 'Cleared',
        4: 'Anomaly',
    };
    
    const chartData = pageItems
    .map((res, i) => {
        const payloadLast = res.payload?.split(":")[res.payload.split(":").length - 1] || "";
        const sequenceNumber = parseInt(payloadLast?.slice(17, -10), 16) || 0;
        const statusRaw = payloadLast?.slice(25, -6) || '';
        const alertRaw = parseInt(payloadLast?.slice(29, -4),16) || 0;
        let alert;
        let statusCode = 4; // default -> Anomaly
        if (alertRaw === 0){
            alert = "Yes";
        } else if (alertRaw === 1){
            alert = "Cleared";
        } else{
            alert = "No";
        }
        if (statusRaw === "00FF") statusCode = 0;
        else if (statusRaw === "0000") statusCode = 1;
        else if (statusRaw === "FF00") statusCode = 2;
        if (alertRaw === 1) statusCode = 3;
        
        return {
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
            time: new Date(res.created_at).toLocaleTimeString(),
            datetime: new Date(res.created_at).toLocaleString(),
            seq: sequenceNumber,
            site: res.site_name,
            statusCode,
            statusRaw,
            alert,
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
        { key: "statusCode", label: "Status", format: (v) => STATUS_MAP[v] ?? "Unknown" },
        { key: "alert", label: "Alert" },
    ]
    
    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Domestic Water Tank (DWT) Sensor Data</h1>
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
                    domain={[0, 4]}
                    tick={{ fontSize: 15 }}
                    ticks={[0,1,2,3,4]}
                    tickFormatter={(v) => STATUS_MAP[v]}
                    allowDecimals={false}
                    width={70}
                />
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={TOOLTIP_FIELDS} />} />
                <Legend wrapperStyle={{ marginTop: '20px' }} itemSorter={() => 0}/>
                <Line type="monotone" dataKey="seq" name="Sequence Number" stroke="#FFFF00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="stepAfter" dataKey="statusCode" name="Water Level Status" stroke="#E53E3E" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res) => {
                    const payloadLast = res.payload?.split(":")[res.payload.split(":").length - 1] || "";
                    const sequenceNumber = parseInt(payloadLast?.slice(17, -10),16) || 0;
                    const statusRaw = payloadLast?.slice(25, -6) || '';
                    const alertRaw = parseInt(payloadLast?.slice(29, -4),16) || 0;
                    let alert;
                    let statusMessage;
                    if (alertRaw === 0){
                        alert = "Yes";
                    } else if (alertRaw === 1){
                        alert = "Cleared";
                    } else{
                        alert = "No";
                    }
                    if (statusRaw === "0000") {
                        statusMessage = "Heartbeat";
                    } else if (statusRaw === "FF00") {
                        statusMessage = `Water Level is Too High (${statusRaw})`;
                    } else if (statusRaw === "00FF") {
                        statusMessage = `Water Level is Too Low (${statusRaw})`;
                    } else {
                        statusMessage = `Anomaly/Sensor Issue Detected (${statusRaw})`;
                    }

                    return (
                        <div key={res.id} className="flex flex-col justify-center border-2 gap-2 p-3 md:p-2 text-center w-full rounded-md text-sm md:text-xl">
                            <p><span className="font-bold">Sensor ID:</span> {res.sensor_id}</p>
                            <p><span className="font-bold">Gateway ID:</span> {res.gateway_id}</p>
                            <p><span className="font-bold">Created At:</span> {new Date(res.created_at).toLocaleString()}</p>
                            <p><span className="font-bold">Updated At:</span> {new Date(res.updated_at).toLocaleString()}</p>
                            <p><span className="font-bold">Site:</span> {res.site_name} (ID: {res.site_id})</p>
                            <p><span className="font-bold">Sequence Number:</span> {sequenceNumber}</p>
                            <p><span className="font-bold">Status:</span> {statusMessage}</p>
                            <p><span className="font-bold">Alert:</span> {alert}</p>
                        </div>
                    )
                })}
            </div>
        </>
    )
}