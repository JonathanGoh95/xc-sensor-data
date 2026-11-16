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

export default function BinSuccess({pageItems,results,handleBack,handleRefresh}){
    const STATUS_MAP = {
        0: 'Calibrating',
        1: 'Heartbeat',
        2: 'Full',
        3: 'Cleared',
        4: 'Anomaly',
    };

    const chartData = pageItems
    .map((res, i) => {
        const userAgent = res.user_agent;
        const payloadLast = res.payload?.split(":")[res.payload.split(":").length - 1] || "";
        let sequenceNumber = parseInt(payloadLast?.slice(17, -18), 16) || 0;
        if (userAgent === "lorawan-uplink-webhook"){
            sequenceNumber += 1;
        }
        const isFullRaw = parseInt(payloadLast?.slice(25, -16), 16);
        const alert = parseInt(payloadLast?.slice(27, -12), 16);
        const maxCalib = parseInt(payloadLast?.slice(31, -8), 16);
        const curr = parseInt(payloadLast?.slice(35, -4), 16);
        let statusCode = 4; // default -> Anomaly
        if (isFullRaw === 0) statusCode = 0;
        else if (isFullRaw === 255) statusCode = 1;
        else if (isFullRaw === 1) statusCode = 2;
        else if (isFullRaw === 3) statusCode = 3;
        
        return {
            datetime: new Date(res.created_at).toLocaleString(),
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
            time: new Date(res.created_at).toLocaleTimeString(),
            seq: sequenceNumber,
            site: res.site_name,
            statusCode,
            alert,
            maxCalib,
            curr,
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
        { key: "statusCode", label: "Bin Status", format: (v) => STATUS_MAP[v] ?? "Unknown" },
        { key: "alert", label: "Alert Sessions" },
        { key: "maxCalib", label: "Max Calibration Range" },
        { key: "curr", label: "Current Range" },
    ]

    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Bin Sensor Data</h1>
            <RefreshBack results={results} handleBack={handleBack} handleRefresh={handleRefresh}/>
            {/* Chart: responsive container that adapts on mobile */}
            <div className="w-full md:w-4/5 h-64 md:h-96 mx-auto px-4 md:px-0">
            <ResponsiveContainer width="105%" height="105%">
                <ComposedChart data={chartData} margin={{top:10}}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="idx" tickFormatter={(i) => chartData[i]?.time} tick={{ fontSize: 15 }} tickMargin={5}/>
                <YAxis yAxisId="left" orientation="left" tick={{ fontSize: 15 }} tickFormatter={(v) => v}/>
                <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 4]}
                    tick={{ fontSize: 15 }}
                    ticks={[0,1,2,3,4]}
                    tickFormatter={(v) => STATUS_MAP[v]}
                    allowDecimals={false}
                    width={80}
                />
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={TOOLTIP_FIELDS} />} />
                <Legend wrapperStyle={{ marginTop: '20px' }}  itemSorter={() => 0}/>
                <Line type="monotone" dataKey="seq" name="Sequence Number" stroke="#FFFF00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="stepAfter" dataKey="statusCode" name="Bin Status" stroke="#EE4035" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="curr" name="Current Range" stroke="#FFA500" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="maxCalib" name="Maximum Calibration Range" stroke="#0392CF" yAxisId="left" strokeWidth={2} dot={{ r: 3 }}/>
                <Line type="monotone" dataKey="alert" name="Alert Sessions" stroke="#38761D" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res) => {
                    const userAgent = res.user_agent;
                    const payloadLast = res.payload?.split(":")[res.payload.split(":").length - 1] || "";
                    let sequenceNumber = parseInt(payloadLast?.slice(17, -18), 16) || 0;
                    if (userAgent === "lorawan-uplink-webhook"){
                        sequenceNumber += 1;
                    }
                    const isFullRaw = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(25, -16),16);
                    const alertSessions = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(27, -12),16);
                    const maxCalibVal = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(31, -8),16);
                    const currRange = parseInt(res.payload?.split(":")[res.payload.split(":").length - 1]?.slice(35, -4),16);
                    let isFull = "Anomaly";
                    if(isFullRaw === 0){
                        isFull = "Calibrating";
                    } else if (isFullRaw === 1){
                        isFull = "Full";
                    } else if (isFullRaw === 255){
                        isFull = "Heartbeat";
                    } else if (isFullRaw === 3){
                        isFull = "Cleared";
                    }

                    return (
                        <div key={res.id} className="flex flex-col justify-center border-2 gap-2 p-3 md:p-2 text-center w-full rounded-md text-sm md:text-xl">
                            <p><span className="font-bold">Sensor ID:</span> {res.sensor_id}</p>
                            <p><span className="font-bold">Gateway ID:</span> {res.gateway_id}</p>
                            <p><span className="font-bold">Created At:</span> {new Date(res.created_at).toLocaleString()}</p>
                            <p><span className="font-bold">Updated At:</span> {new Date(res.updated_at).toLocaleString()}</p>
                            <p><span className="font-bold">Site:</span> {res.site_name} (ID: {res.site_id})</p>
                            <p><span className="font-bold">Sequence Number:</span> {sequenceNumber}</p>
                            <p><span className="font-bold">Bin Status:</span> {isFull}</p>
                            <p><span className="font-bold">Alert Sessions:</span> {alertSessions}</p>
                            <p><span className="font-bold">Maximum Calibration Value:</span> {maxCalibVal}</p>
                            <p><span className="font-bold">Current Range:</span> {currRange}</p>
                        </div>
                    )
                })}
            </div>
        </>
    )
}