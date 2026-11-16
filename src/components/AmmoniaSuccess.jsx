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

export default function AmmoniaSuccess({pageItems,results,handleBack,handleRefresh}){
    const chartData = pageItems
    .map((res, i) => {
        const payloadLast = res.payload?.split(":")[res.payload.split(":").length - 1] || "";
        const sequenceNumber = parseInt(payloadLast?.slice(17, -8), 16) || 0;
        const ammoniaVal = parseInt(payloadLast?.slice(25, -6), 16) / 10 || 0;
        const testRaw = parseInt(payloadLast?.slice(27, -4), 16) || '';
        const testCode = testRaw === 255 ? 1 : 0;
        const testStatus = testRaw === 255 ? "Testing" : "Normal";
        return {
            // Unique x-axis key: Recharts' axis tooltip looks up the hovered point by its
            // x-axis value and takes the first match, so packets sharing the same
            // (second-resolution) time label would all show the first one's data.
            idx: i,
            time: new Date(res.created_at).toLocaleTimeString(),
            datetime: new Date(res.created_at).toLocaleString(),
            seq: sequenceNumber,
            site: res.site_name,
            ammoniaVal,
            testCode,
            testStatus,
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
        { key: "ammoniaVal", label: "Ammonia Value (ppm)" },
        { key: "testStatus", label: "Testing Status" },
    ]

    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Ammonia Sensor Data</h1>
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
                    domain={[0, 1]}
                    tick={{ fontSize: 16 }}
                    ticks={[0,1]}
                    tickFormatter={(v) => v === 0 ? 'Normal' : 'Testing'}
                    allowDecimals={false}
                    width={70}
                />
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={TOOLTIP_FIELDS} />} />
                <Legend wrapperStyle={{ marginTop: '20px' }} itemSorter={() => 0}/>
                <Line type="monotone" dataKey="seq" name="Sequence Number" stroke="#FFFF00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="ammoniaVal" name="Ammonia Value (ppm)" stroke="#3182CE" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="stepAfter" dataKey="testCode" name="Testing Status" stroke="#E53E3E" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res) => {
                    const sequenceNumber = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(17, -8),16) || 0;
                    const ammoniaVal = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(25, -6),16) / 10 || 0;
                    const testStatusRaw = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(27, -4),16) || '';
                    let testStatus;
                    if (testStatusRaw === 255){
                        testStatus = "Testing";
                    } else{
                        testStatus = "Normal";
                    }
                    return (
                        <div key={res.id} className="flex flex-col justify-center border-2 gap-2 p-3 md:p-2 text-center w-full rounded-md text-sm md:text-xl">
                            <p><span className="font-bold">Sensor ID:</span> {res.sensor_id}</p>
                            <p><span className="font-bold">Gateway ID:</span> {res.gateway_id}</p>
                            <p><span className="font-bold">Created At:</span> {new Date(res.created_at).toLocaleString()}</p>
                            <p><span className="font-bold">Updated At:</span> {new Date(res.updated_at).toLocaleString()}</p>
                            <p><span className="font-bold">Site:</span> {res.site_name} (ID: {res.site_id})</p>
                            <p><span className="font-bold">Sequence Number:</span> {sequenceNumber}</p>
                            <p><span className="font-bold">Ammonia Value:</span> {ammoniaVal} ppm</p>
                            <p><span className="font-bold">Testing Status:</span> {testStatus}</p>
                        </div>
                    )
                })}
            </div>
        </>
    )
}