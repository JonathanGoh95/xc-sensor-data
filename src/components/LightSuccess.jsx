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

export default function LightSuccess({pageItems,results,handleBack,handleRefresh}){
    const chartData = pageItems
    .map((res, i) => {
        const payloadLast = res.payload?.split(":")[res.payload.split(":").length - 1] || "";
        const sequenceNumber = parseInt(payloadLast?.slice(17, -14), 16) || 0;
        const ldr1 = parseInt(payloadLast?.slice(25, -10),16) || 0;
        const ldr2 = parseInt(payloadLast?.slice(29, -6),16) || 0;
        const temp = parseFloat(parseInt(payloadLast?.slice(33, -2),16) / 10) || 0;
        
        return {
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
            time: new Date(res.created_at).toLocaleTimeString(),
            datetime: new Date(res.created_at).toLocaleString(),
            seq: sequenceNumber,
            sensor_id: res.sensor_id,
            gateway_id: res.gateway_id,
            site: res.site_name,
            ldr1,
            ldr2,
            temp,
        };
    })

    const TOOLTIP_FIELDS = [
        { key: "datetime", bold: true },
        { key: "sensor_id", label: "Sensor ID" },
        { key: "gateway_id", label: "Gateway ID" },
        { key: "site", label: "Site" },
        { key: "seq", label: "Sequence Number" },
        { key: "ldr1", label: "LDR 1 Value" },
        { key: "ldr2", label: "LDR 2 Value" },
        { key: "temp", label: "Temperature", format: (v) => `${v}°C` },
    ]
    
    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Light Sensor Data</h1>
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
                    tick={{ fontSize: 15 }}
                    tickFormatter={(v) => v}
                />
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={TOOLTIP_FIELDS} />} />
                <Legend wrapperStyle={{ marginTop: '20px' }} />
                <Line type="monotone" dataKey="seq" name="Sequence Number" stroke="#FFFF00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="ldr1" name="LDR 1" stroke="#3182CE" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="ldr2" name="LDR 2" stroke="#E53E3E" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="temp" name="Temperature" stroke="#9532A8" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res) => {
                    const sequenceNumber = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(17, -14),16) || '';
                    const LDR1val = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(25, -10),16) || 0;
                    const LDR2val = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(29, -6),16) || 0;
                    const temp = parseFloat(parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(33, -2),16) / 10) || 0;

                    return (
                        <div key={res.id} className="flex flex-col justify-center border-2 gap-2 p-3 md:p-2 text-center w-full rounded-md text-sm md:text-xl">
                            <p><span className="font-bold">Sensor ID:</span> {res.sensor_id}</p>
                            <p><span className="font-bold">Gateway ID:</span> {res.gateway_id}</p>
                            <p><span className="font-bold">Created At:</span> {new Date(res.created_at).toLocaleString()}</p>
                            <p><span className="font-bold">Updated At:</span> {new Date(res.updated_at).toLocaleString()}</p>
                            <p><span className="font-bold">Site:</span> {res.site_name} (ID: {res.site_id})</p>
                            <p><span className="font-bold">Sequence Number:</span> {sequenceNumber}</p>
                            <p><span className="font-bold">LDR 1 Value:</span> {LDR1val}</p>
                            <p><span className="font-bold">LDR 2 Value:</span> {LDR2val}</p>
                            <p><span className="font-bold">Temperature:</span> {temp}°C</p>
                        </div>
                    )
                })}
            </div>
        </>
    )
}