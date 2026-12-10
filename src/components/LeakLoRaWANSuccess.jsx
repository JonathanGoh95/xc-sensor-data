import RefreshBack from "./RefreshBack";
import ChartTooltip from "./ChartTooltip";
import { getLeakUplink } from "../config/leakLoRaWAN";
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

export default function LeakLoRaWANSuccess({pageItems,results,handleBack,handleRefresh}){
    // Keyed by the payload's status byte (status_code)
    const STATUS_MAP = {
        0: 'Normal (No Leaks)',
        1: 'Cable Disconnection',
        2: 'Leak Detected',
        3: 'Leak + Disconnection',
    };

    // "heartbeat" -> "Heartbeat"; an unknown message type comes through as its raw number
    const formatMsgType = (msgType) => typeof msgType === "string" ? msgType.charAt(0).toUpperCase() + msgType.slice(1) : `Unknown (${msgType})`;
    const formatLeakPos = (leak) => leak.leak_detected ? (leak.leak_position_m ?? '-') + " m" : leak.cable_disconnected ? "Disconnected" : "No Leaks";
    const formatCableLength = (leak) => leak.cable_disconnected ? "Disconnected" : (leak.cable_length_m ?? '-') + " m";

    const chartData = pageItems
    .map((res, i) => {
        const leak = getLeakUplink(res);
        return {
            sensorID: res.payload?.end_device_ids?.device_id?.slice(4).toUpperCase() || '',
            devAddr: res.payload?.end_device_ids?.dev_addr,
            gateway_eui: res.payload?.uplink_message?.rx_metadata?.[0]?.gateway_ids?.eui,
            idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
            time: new Date(res.created_at).toLocaleTimeString(),
            datetime: new Date(res.created_at).toLocaleString(),
            seq: res.payload?.uplink_message?.f_cnt || 0,
            msgType: formatMsgType(leak.msg_type),
            relayAddr: leak.relay_address,
            statusCode: leak.status_code,
            leakPos: leak.leak_position_m ?? 0,
            leakPosText: formatLeakPos(leak),
            cableLength: leak.cable_length_m,
            cableLengthText: formatCableLength(leak),
            unitRes: leak.unit_resistance_ohm_m,
            cableDisconnected: leak.cable_disconnected,
        };
    })

    const TOOLTIP_FIELDS = [
        { key: "datetime", bold: true },
        { key: "sensorID", label: "Sensor ID" },
        { key: "devAddr", label: "Device Address" },
        { key: "gateway_eui", label: "Gateway EUI" },
        { key: "seq", label: "Sequence Number" },
        { key: "msgType", label: "Message Type" },
        { key: "relayAddr", label: "Relay Address" },
        { key: "unitRes", label: "Unit Cable Resistance", format: (v) => v.toFixed(1) + " Ω/m" },
        { key: "cableLengthText", label: "Cable Length" },
        { key: "statusCode", label: "Leak Status", format: (v) => STATUS_MAP[v] ?? "Unknown" },
        { key: "leakPosText", label: "Leak Position" },
        { key: "cableDisconnected", label: "Wire Connection Status", format: (v) => v ? "Disconnected" : "Connected" },
    ]

    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Leak Sensor (LoRaWAN) Data</h1>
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
                    const leak = getLeakUplink(res);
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
                            <p><span className="font-bold">Message Type:</span> {formatMsgType(leak.msg_type)}</p>
                            <p><span className="font-bold">Relay Address:</span> {leak.relay_address}</p>
                            <p><span className="font-bold">Unit Cable Resistance:</span> {leak.unit_resistance_ohm_m.toFixed(1)} Ω/m</p>
                            <p><span className="font-bold">Cable Length:</span> {formatCableLength(leak)}</p>
                            <p><span className="font-bold">Leak Status:</span> {STATUS_MAP[leak.status_code] ?? "Unknown"}</p>
                            <p><span className="font-bold">Leak Position:</span> {formatLeakPos(leak)}</p>
                            <p><span className="font-bold">Wire Connection Status:</span> {leak.cable_disconnected ? "Disconnected" : "Connected"}</p>
                        </div>
                    )
                })}
            </div>
        </>
    )
}
