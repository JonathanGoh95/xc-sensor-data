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

export default function IAQSuccess({pageItems,results,handleBack,handleRefresh}){
    const chartData = pageItems
    .map((res, i) => {
        const payloadLast = res.payload?.split(":")[res.payload.split(":").length - 1] || "";
        const sequenceNumber = parseInt(payloadLast?.slice(17, -34), 16) || 0;
        const etoh = parseInt(payloadLast?.slice(25, -30), 16) / 100 || 0;
        const tvoc = parseInt(payloadLast?.slice(29, -28), 16) / 50 || 0;
        const eco2 = parseInt(payloadLast?.slice(31, -24), 16) || 0;
        const iaq = parseInt(payloadLast?.slice(35, -22), 16) / 10 || 0;
        const co2 = parseInt(payloadLast?.slice(37, -18), 16) || 0;
        const temp = parseInt(payloadLast?.slice(41, -14), 16) / 10 || 0;
        const humidity = parseInt(payloadLast?.slice(45, -12), 16);
        const lux = parseInt(payloadLast?.slice(47, -8), 16);
        const pm25 = parseInt(payloadLast?.slice(51, -4), 16);
        
        return {
            datetime: new Date(res.created_at).toLocaleString(),
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
            time: new Date(res.created_at).toLocaleTimeString(),
            seq: sequenceNumber,
            site: res.site_name,
            etoh,
            tvoc,
            eco2,
            iaq,
            co2,
            temp,
            humidity,
            lux,
            pm25,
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
        { key: "etoh", label: "Ethanol", format: (v) => `${v} ppm` },
        { key: "tvoc", label: "Total VOC", format: (v) => `${v} ppm` },
        { key: "eco2", label: "Equivalent CO2", format: (v) => `${v} ppm` },
        { key: "iaq", label: "Indoor Air Quality" },
        { key: "co2", label: "CO2", format: (v) => `${v} ppm` },
        { key: "temp", label: "Temperature", format: (v) => `${v} °C` },
        { key: "humidity", label: "Humidity", format: (v) => `${v} %` },
        { key: "lux", label: "Ambient Light", format: (v) => `${v} klux` },
        { key: "pm25", label: "PM2.5", format: (v) => `${v} µg/m³` },
    ]

    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Indoor Air Quality (IAQ) Sensor Data</h1>
            <RefreshBack results={results} handleBack={handleBack} handleRefresh={handleRefresh}/>
            {/* Chart: responsive container that adapts on mobile */}
            <div className="w-full md:w-4/5 h-64 md:h-96 mx-auto px-4 md:px-0">
            <ResponsiveContainer width="105%" height="105%">
                <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="idx" tickFormatter={(i) => chartData[i]?.time} tick={{ fontSize: 15 }} tickMargin={5}/>
                <YAxis yAxisId="left" orientation="left" tick={{ fontSize: 15 }} tickFormatter={(v) => v}/>
                <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 3]}
                    tick={{ fontSize: 15 }}
                    tickFormatter={(v) => v}
                    allowDecimals={false}
                    width={80}
                />
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={TOOLTIP_FIELDS} />} />
                <Legend wrapperStyle={{ marginTop: '20px' }} itemSorter={() => 0}/>
                <Line type="monotone" dataKey="seq" name="Sequence Number" stroke="#FFFF00" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="etoh" name="Ethanol" stroke="#1E90FF" yAxisId="left" strokeWidth={2} dot={{ r: 3 }}/>
                <Line type="monotone" dataKey="tvoc" name="Total VOC" stroke="#FF6347" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="eco2" name="Equivalent CO2" stroke="#228B22" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="iaq" name="Indoor Air Quality" stroke="#DC143C" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="co2" name="CO2" stroke="#FF1493" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="temp" name="Temperature" stroke="#008B8B" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="humidity" name="Humidity" stroke="#9932CC" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="lux" name="Ambient Light" stroke="#8B5A00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="pm25" name="PM2.5" stroke="#004D4D" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res) => {
                    const payloadLast = res.payload?.split(":")[res.payload.split(":").length - 1] || "";
                    const sequenceNumber = parseInt(payloadLast?.slice(17, -34), 16) || 0;
                    const etoh = parseInt(payloadLast?.slice(25, -30), 16) / 100 || 0;
                    const tvoc = parseInt(payloadLast?.slice(29, -28), 16) / 50 || 0;
                    const eco2 = parseInt(payloadLast?.slice(31, -24), 16) || 0;
                    const iaq = parseInt(payloadLast?.slice(35, -22), 16) / 10 || 0;
                    const co2 = parseInt(payloadLast?.slice(37, -18), 16) || 0;
                    const temp = parseInt(payloadLast?.slice(41, -14), 16) / 10 || 0;
                    const humidity = parseInt(payloadLast?.slice(45, -12), 16);
                    const lux = parseInt(payloadLast?.slice(47, -8), 16);
                    const pm25 = parseInt(payloadLast?.slice(51, -4), 16);

                    return (
                        <div key={res.id} className="flex flex-col justify-center border-2 gap-2 p-3 md:p-2 text-center w-full rounded-md text-sm md:text-xl">
                            <p><span className="font-bold">Sensor ID:</span> {res.sensor_id}</p>
                            <p><span className="font-bold">Gateway ID:</span> {res.gateway_id}</p>
                            <p><span className="font-bold">Created At:</span> {new Date(res.created_at).toLocaleString()}</p>
                            <p><span className="font-bold">Updated At:</span> {new Date(res.updated_at).toLocaleString()}</p>
                            <p><span className="font-bold">Site:</span> {res.site_name} (ID: {res.site_id})</p>
                            <p><span className="font-bold">Sequence Number:</span> {sequenceNumber}</p>
                            <p><span className="font-bold">Ethanol:</span> {etoh} ppm</p>
                            <p><span className="font-bold">Total VOC:</span> {tvoc} ppm</p>
                            <p><span className="font-bold">Equivalent CO2:</span> {eco2} ppm</p>
                            <p><span className="font-bold">Indoor Air Quality:</span> {iaq}</p>
                            <p><span className="font-bold">CO2:</span> {co2} ppm</p>
                            <p><span className="font-bold">Temperature:</span> {temp} °C</p>
                            <p><span className="font-bold">Humidity:</span> {humidity} %</p>
                            <p><span className="font-bold">Ambient Light:</span> {lux} klux</p>
                            <p><span className="font-bold">PM2.5:</span> {pm25} µg/m³</p>
                        </div>
                    )
                })}
            </div>
        </>
    )
}