import RefreshBack from "./RefreshBack";
import ChartTooltip from "./ChartTooltip";
import { getTempHumidityUplink } from "../config/tempHumidityLoRaWAN";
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

// "heartbeat" -> "Heartbeat"; an unknown message type comes through as its raw number
const formatMsgType = (msgType) => typeof msgType === "string" ? msgType.charAt(0).toUpperCase() + msgType.slice(1) : `Unknown (${msgType})`;

const STATUS_LABELS = {
    ok: "Normal",
    no_reply: "Transmitter Not Answering",
    invalid_reading: "Invalid Reading",
    probe_abnormal: "Probe Abnormal",
};
const formatStatus = (status) => STATUS_LABELS[status] ?? `Unknown (${status})`;

// While the transmitter is faulty there is no reading (null): shown as "No reading", and left as a gap in the chart.
const reading = (unit) => (v) => v == null ? "No reading" : `${v}${unit}`;
const formatTemp = reading("°C");
const formatHumidity = reading("% RH");

export default function TempHumidityLoRaWANSuccess({pageItems,results,handleBack,handleRefresh}){
    const chartData = pageItems
    .map((res, i) => {
        const p = getTempHumidityUplink(res);
        return {
            ...lorawanMeta(res),
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
            msgType: formatMsgType(p.msg_type),
            address: p.sensor_address,
            status: formatStatus(p.status),
            temp: p.temperature_c,
            humidity: p.humidity_rh,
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
        { key: "msgType", label: "Message Type" },
        { key: "address", label: "MODBUS Address" },
        { key: "status", label: "Sensor Status" },
        { key: "temp", label: "Temperature", format: formatTemp },
        { key: "humidity", label: "Humidity", format: formatHumidity },
    ]

    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Temperature & Humidity Sensor (LoRaWAN) Data</h1>
            <RefreshBack results={results} handleBack={handleBack} handleRefresh={handleRefresh}/>
            {/* Chart: responsive container that adapts on mobile */}
            <div className="w-full md:w-4/5 h-64 md:h-96 mx-auto px-4 md:px-0">
            <ResponsiveContainer width="105%" height="105%">
                <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="idx" tickFormatter={(i) => chartData[i]?.time} tick={{ fontSize: 15 }} tickMargin={5}/>
                {/* Left axis for sequence numbers, right axis for temperature and humidity */}
                <YAxis yAxisId="left" orientation="left" tick={{ fontSize: 15 }} tickFormatter={(v) => v} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 15 }} tickFormatter={(v) => v} width={80}/>
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={TOOLTIP_FIELDS} />} />
                <Legend wrapperStyle={{ marginTop: '20px' }} itemSorter={() => 0}/>
                <Line type="monotone" dataKey="seq" name="Sequence Number" stroke="#FFFF00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="temp" name="Temperature (°C)" stroke="#E53E3E" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="humidity" name="Humidity (% RH)" stroke="#3182CE" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res) => {
                    const p = getTempHumidityUplink(res);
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
                            <p><span className="font-bold">Message Type:</span> {formatMsgType(p.msg_type)}</p>
                            <p><span className="font-bold">MODBUS Address:</span> {p.sensor_address}</p>
                            <p><span className="font-bold">Sensor Status:</span> {formatStatus(p.status)}</p>
                            <p><span className="font-bold">Temperature:</span> {formatTemp(p.temperature_c)}</p>
                            <p><span className="font-bold">Humidity:</span> {formatHumidity(p.humidity_rh)}</p>
                        </div>
                    )
                })}
            </div>
        </>
    )
}
