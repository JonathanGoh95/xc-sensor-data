import RefreshBack from "./RefreshBack";
import ChartTooltip from "./ChartTooltip";
import { getDwtUplink, CONDITION } from "../config/dwtLoRaWAN";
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

export default function DWTLoRaWANSuccess({pageItems,results,handleBack,handleRefresh}){
    const chartData = pageItems
    .map((res, i) => {
        const dwt = getDwtUplink(res);
        return {
            sensorID: res.payload?.end_device_ids?.device_id?.slice(4).toUpperCase() || '',
            devAddr: res.payload?.end_device_ids?.dev_addr,
            gateway_eui: res.payload?.uplink_message?.rx_metadata?.[0]?.gateway_ids?.eui,
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
            time: new Date(res.created_at).toLocaleTimeString(),
            datetime: new Date(res.created_at).toLocaleString(),
            seq: res.payload?.uplink_message?.f_cnt || 0,
            highSensor: dwt.highSensor,
            lowSensor: dwt.lowSensor,
            alert: dwt.alert,
            condition: dwt.condition,
            conditionCode: dwt.conditionCode,
        };
    })

    const TOOLTIP_FIELDS = [
        { key: "datetime", bold: true },
        { key: "sensorID", label: "Sensor ID" },
        { key: "devAddr", label: "Device Address" },
        { key: "gateway_eui", label: "Gateway EUI" },
        { key: "seq", label: "Sequence Number" },
        { key: "highSensor", label: "High Sensor" },
        { key: "lowSensor", label: "Low Sensor" },
        { key: "condition", label: "Water Level" },
        { key: "alert", label: "Alert Type" },
    ]

    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Domestic Water Tank (DWT) Sensor (LoRaWAN) Data</h1>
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
                    domain={[0, 3]}
                    tick={{ fontSize: 15 }}
                    ticks={[0,1,2,3]}
                    tickFormatter={(v) => CONDITION[v]}
                    allowDecimals={false}
                    width={80}
                />
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={TOOLTIP_FIELDS} />} />
                <Legend wrapperStyle={{ marginTop: '20px' }} itemSorter={() => 0}/>
                <Line type="monotone" dataKey="seq" name="Sequence Number" stroke="#FFFF00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="stepAfter" dataKey="conditionCode" name="Water Level Status" stroke="#E53E3E" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res) => {
                    const dwt = getDwtUplink(res);
                    const sequenceNumber = res.payload?.uplink_message?.f_cnt || 0;
                    const sensorID = res.payload?.end_device_ids?.device_id?.slice(4).toUpperCase() || '';
                    return (
                        <div key={res.id} className="flex flex-col justify-center border-2 gap-2 p-3 md:p-2 text-center w-full rounded-md text-sm md:text-xl">
                            <p><span className="font-bold">Sensor ID:</span> {sensorID}</p>
                            <p><span className="font-bold">Device Address:</span> {res.payload?.end_device_ids?.dev_addr}</p>
                            <p><span className="font-bold">Gateway EUI:</span> {res.payload?.uplink_message?.rx_metadata?.[0]?.gateway_ids?.eui}</p>
                            <p><span className="font-bold">Created At:</span> {new Date(res.created_at).toLocaleString()}</p>
                            <p><span className="font-bold">Received At:</span> {new Date(res.payload?.received_at).toLocaleString()}</p>
                            <p><span className="font-bold">Sequence Number:</span> {sequenceNumber}</p>
                            <p><span className="font-bold">High Sensor:</span> {dwt.highSensor}</p>
                            <p><span className="font-bold">Low Sensor:</span> {dwt.lowSensor}</p>
                            <p><span className="font-bold">Water Level:</span> {dwt.condition}</p>
                            <p><span className="font-bold">Alert Type:</span> {dwt.alert}</p>
                        </div>
                    )
                })}
            </div>
        </>
    )
}
