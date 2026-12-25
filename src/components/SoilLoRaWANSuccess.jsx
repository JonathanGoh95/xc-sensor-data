import RefreshBack from "./RefreshBack";
import ChartTooltip from "./ChartTooltip";
import { getSoilUplink } from "../config/soilLoRaWAN";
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

const formatMode = (mode) => mode === 0 ? "Normal" : "Calibration";

export default function SoilLoRaWANSuccess({pageItems,results,handleBack,handleRefresh}){
    const chartData = pageItems
    .map((res, i) => ({
        ...lorawanMeta(res),
        ...getSoilUplink(res),
        idx: i, // unique x-axis key: Recharts' tooltip matches the first point with the same x value, so same-second packets would share one tooltip
    }))

    const TOOLTIP_FIELDS = [
        { key: "datetime", bold: true },
        { key: "devEui", label: "Sensor ID" },
        { key: "gatewayEui", label: "Gateway EUI" },
        { key: "signal", label: "Signal" },
        ...DATA_RATE_FIELDS,
        { key: "site", label: "Site" },
        { key: "seq", label: "Sequence Number" },
        { key: "dryReference", label: "Dryness Base Value" },
        { key: "rawMoisture", label: "Raw Moisture Value" },
        { key: "ldr", label: "LDR Value" },
        { key: "temperatureC", label: "Temperature", format: (v) => `${v}°C` },
        { key: "moisturePercent", label: "Moisture Percentage", format: (v) => `${v}%` },
        { key: "mode", label: "Mode", format: formatMode },
    ]

    return(
        <>
            <h1 className="font-bold italic text-2xl sm:text-3xl md:text-4xl lg:text-5xl text-center">Soil Sensor (ATmega328PB) (LoRaWAN) Data</h1>
            <RefreshBack results={results} handleBack={handleBack} handleRefresh={handleRefresh}/>
            {/* Chart: responsive container that adapts on mobile */}
            <div className="w-full md:w-4/5 h-64 md:h-96 mx-auto px-4 md:px-0">
            <ResponsiveContainer width="105%" height="105%">
                <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="idx" tickFormatter={(i) => chartData[i]?.time} tick={{ fontSize: 15 }} tickMargin={5}/>
                {/* Left axis for sequence numbers and ADC values, right axis for temperature and moisture percentage */}
                <YAxis yAxisId="left" orientation="left" tick={{ fontSize: 15 }} tickFormatter={(v) => v} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 15 }} tickFormatter={(v) => v} width={60}/>
                <Tooltip wrapperStyle={{ zIndex: 10 }} content={(p) => <ChartTooltip {...p} fields={TOOLTIP_FIELDS} />} />
                <Legend wrapperStyle={{ marginTop: '20px' }} itemSorter={() => 0}/>
                <Line type="monotone" dataKey="seq" name="Sequence Number" stroke="#FFFF00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="moisturePercent" name="Moisture Percentage" stroke="#9532A8" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="rawMoisture" name="Raw Moisture Value" stroke="#00FF00" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="dryReference" name="Dryness Base Value" stroke="#004D4D" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="ldr" name="LDR Value" stroke="#3182CE" yAxisId="left" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="temperatureC" name="Temperature" stroke="#E53E3E" yAxisId="right" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
            </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:w-4/5 justify-items-center px-4 md:px-0 py-0 md:py-4">
                {pageItems.map((res) => {
                    const s = getSoilUplink(res);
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
                            <p><span className="font-bold">Dryness Base Value:</span> {s.dryReference}</p>
                            <p><span className="font-bold">Raw Moisture Value:</span> {s.rawMoisture}</p>
                            <p><span className="font-bold">LDR Value:</span> {s.ldr}</p>
                            <p><span className="font-bold">Temperature:</span> {s.temperatureC}°C</p>
                            <p><span className="font-bold">Moisture Percentage:</span> {s.moisturePercent}%</p>
                            <p><span className="font-bold">Mode:</span> {formatMode(s.mode)}</p>
                        </div>
                    )
                })}
            </div>
        </>
    )
}
