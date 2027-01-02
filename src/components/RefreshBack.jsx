import { useContext } from "react"
import { AutoRefreshContext, REFRESH_OPTIONS } from "../context/AutoRefreshContext"
import { packetStats } from "../config/packetStats"

// monthlyTotal: text from config/monthlyTotals, for the sensors that have one
export default function RefreshBack({results,handleBack,handleRefresh,monthlyTotal}){
    const {autoRefresh,setAutoRefresh,refreshInterval,setRefreshInterval,lastUpdated,refreshing,pageItems} = useContext(AutoRefreshContext)
    const hasResults = results?.data?.length > 0
    // Covers only the page on screen
    const stats = hasResults && pageItems.length > 0 ? packetStats(results.data, pageItems) : null

    // Mobile: controls wrap into a 2-up grid inside a capped width, bigger tap targets.
    // Desktop (md+): single horizontal row, unchanged.
    const btn = "border rounded hover:cursor-pointer px-3 py-2 md:py-1 flex-1 min-w-[8rem] md:flex-none md:min-w-0"

    return(
        <div className="flex flex-col items-center gap-1 w-full">
            <div className="flex flex-row flex-wrap justify-center gap-2 w-full max-w-xs text-lg
                            md:flex-nowrap md:w-auto md:max-w-none md:gap-4 md:text-2xl md:items-center">
                {hasResults ? <button onClick={handleRefresh} className={btn}>Refresh</button> : null}
                <button onClick={handleBack} className={btn}>Back</button>
                {hasResults ? (
                    <>
                        <button
                            onClick={()=>setAutoRefresh(!autoRefresh)}
                            title={autoRefresh ? `Refreshing every ${refreshInterval}s` : "Start auto refresh"}
                            className={`${btn} ${autoRefresh ? "border-red-500 text-red-600 dark:border-red-400 dark:text-red-400" : "border-green-600 text-green-700 dark:border-green-500 dark:text-green-400"}`}>
                            {autoRefresh ? "Stop Auto" : "Auto Refresh"}
                        </button>
                        <select
                            value={refreshInterval}
                            onChange={({target})=>setRefreshInterval(Number(target.value))}
                            title="Seconds between auto refreshes"
                            aria-label="Auto refresh interval in seconds"
                            className={`${btn} text-center`}>
                            {REFRESH_OPTIONS.map((seconds)=>(
                                <option key={seconds} value={seconds}>{seconds}s</option>
                            ))}
                        </select>
                    </>
                ) : null}
            </div>
            {hasResults && (autoRefresh || lastUpdated) ? (
                <div className="flex items-center justify-center gap-2 text-xs md:text-base text-gray-500 dark:text-gray-400 mt-1">
                    <span className={`inline-block w-2 h-2 rounded-full shrink-0 ${refreshing ? "bg-green-500 animate-ping" : autoRefresh ? "bg-green-500" : "bg-gray-400"}`}></span>
                    <span>
                        {refreshing ? "Refreshing…" : lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : "Auto refresh on"}
                    </span>
                </div>
            ) : null}
            {stats ? (
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs md:text-base font-semibold"
                     title={`Based on the ${pageItems.length} packets on this page`}>
                    <span className="text-red-600 dark:text-red-400">
                        {stats.missed === null
                            ? "Missed Packets: N/A (no sequence number)"
                            : `Missed Packets (by ${stats.interval ? `${stats.interval / 60}-min interval` : "sequence number"}): ${stats.missed}`}
                    </span>
                    {/* LoRaWAN only: LoRa records carry no radio readings */}
                    {stats.spreadingFactor ? (
                        <span className="text-blue-800 dark:text-blue-400">Spreading Factor: {stats.spreadingFactor}</span>
                    ) : null}
                    {stats.codingRate ? (
                        <span className="text-blue-800 dark:text-blue-400">Coding Rate: {stats.codingRate}</span>
                    ) : null}
                    {stats.signal ? (
                        <span className="text-yellow-300">
                            Average RSSI/SNR: {stats.signal.rssi.toFixed(1)} dBm / {stats.signal.snr.toFixed(1)} dB
                        </span>
                    ) : null}
                    {/* On a line of its own on mobile */}
                    {monthlyTotal ? (
                        <span className="w-full md:w-auto text-center text-purple-900 dark:text-purple-300"
                              title="Running total for the whole month, the same on every page within it">
                            {monthlyTotal}
                        </span>
                    ) : null}
                </div>
            ) : null}
        </div>
    )
}
