import { useEffect } from 'react'

const NETWORK_TYPES = [
    { value: "lora", label: "LoRa" },
    { value: "lorawan", label: "LoRaWAN" },
]

// Dropdown choices for each network type. The radio buttons already say which network
// is listed, so the labels don't need a " (LoRaWAN)" suffix. This only groups the
// dropdown: which API a sensor is fetched from is decided by LORAWAN_SENSORS in Results.
// Keep each list in alphabetical order by label.
const SENSOR_OPTIONS = {
    lora: [
        { value: "ammonia", label: "Ammonia Sensor" },
        { value: "bin", label: "Bin Sensor" },
        { value: "crowd", label: "Crowd Counter" },
        { value: "dwt", label: "DWT Sensor" },
        { value: "energy", label: "Energy Monitor" },
        { value: "float", label: "Float Switch Sensor" },
        { value: "iaq", label: "IAQ Sensor" },
        // { value: "ked", label: "KED Sensor" },
        { value: "leak", label: "Leak Sensor" },
        { value: "light", label: "Light Sensor" },
        { value: "pkt", label: "Packet Sender" },
        { value: "people", label: "People Counter" },
        { value: "pHChlorine", label: "pH + Chlorine Sensor" },
        { value: "pH", label: "pH Sensor" },
        { value: "soil", label: "Soil Sensor" },
        { value: "touch", label: "Toilet Panel (Touchscreen)" },
        { value: "water", label: "Waterflow Sensor" },
    ],
    lorawan: [
        { value: "ammoniaLoRaWAN", label: "Ammonia Sensor" },
        { value: "dwtLoRaWAN", label: "DWT Sensor" },
        { value: "energyLoRaWAN", label: "Energy Monitor" },
        { value: "leakLoRaWAN", label: "Leak Sensor" },
        { value: "packetLoRaWAN", label: "Packet Sender" },
        { value: "peopleMOKO", label: "People Counter" },
        { value: "pHChlorineLoRaWAN", label: "pH + Chlorine Sensor" },
        { value: "pHLoRaWAN", label: "pH Sensor" },
        { value: "soilLoRaWAN", label: "Soil Sensor (ATmega328PB)" },
        { value: "tempHumidityLoRaWAN", label: "Temp & Humidity Sensor" },
        { value: "touchLoRaWAN", label: "Toilet Panel (Touchscreen)" },
        { value: "vibration", label: "Vibration Sensor" },
        { value: "waterLoRaWAN", label: "Waterflow Sensor" },
    ],
}

export default function Search({handleSubmit,setQuery,queryID,setQueryID,sensorType,setSensorType,networkType,setNetworkType}){
    // The selected sensor belongs to the old network's list, so clear it on a switch.
    const handleNetworkChange = (value) => {
        setNetworkType(value)
        setSensorType('')
    }

    useEffect(() => {
        if (sensorType === 'dwt' || sensorType === 'dwtLoRaWAN') setQuery(import.meta.env.VITE_DWT)
        else if (sensorType === 'bin') setQuery(import.meta.env.VITE_BIN)
        else if (sensorType === 'ked') setQuery(import.meta.env.VITE_KED)
        else if (sensorType === 'light') setQuery(import.meta.env.VITE_LIGHT)
        else if (sensorType === 'people') setQuery(import.meta.env.VITE_PEOPLE)
        else if (sensorType === 'crowd') setQuery(import.meta.env.VITE_CROWD)
        else if (sensorType === 'pkt' || sensorType === 'packetLoRaWAN') setQuery(import.meta.env.VITE_PACKET)
        else if (sensorType === 'pH' || sensorType === 'pHLoRaWAN') setQuery(import.meta.env.VITE_PH)
        else if (sensorType === 'pHChlorine' || sensorType === 'pHChlorineLoRaWAN') setQuery(import.meta.env.VITE_PH_CHLORINE)
        else if (sensorType === 'water' || sensorType === 'waterLoRaWAN') setQuery(import.meta.env.VITE_WATER)
        else if (sensorType === 'soil' || sensorType === 'soilLoRaWAN') setQuery(import.meta.env.VITE_SOIL)
        else if (sensorType === 'tempHumidityLoRaWAN') setQuery(import.meta.env.VITE_TEMP_HUMIDITY)
        else if (sensorType === 'float') setQuery(import.meta.env.VITE_FLOAT)
        else if (sensorType === 'leak' || sensorType === 'leakLoRaWAN') setQuery(import.meta.env.VITE_LEAK)
        else if (sensorType === 'ammonia' || sensorType === 'ammoniaLoRaWAN') setQuery(import.meta.env.VITE_AMMONIA)
        else if (sensorType === 'iaq') setQuery(import.meta.env.VITE_IAQ)
        else if (sensorType === 'touch' || sensorType === 'touchLoRaWAN') setQuery(import.meta.env.VITE_TOUCH)
        else if (sensorType === 'vibration') setQuery(import.meta.env.VITE_VIBRATION)
        else if (sensorType === 'energy' || sensorType === 'energyLoRaWAN') setQuery(import.meta.env.VITE_ENERGY)
        else setQuery('')
    }, [sensorType, setQuery])

    return(
            <form className="flex flex-col items-center justify-center gap-4 mt-6 px-4 md:px-0" onSubmit={handleSubmit}>
                <fieldset className="flex items-center justify-center gap-6 md:gap-8">
                    <legend className="sr-only">Network Type</legend>
                    {NETWORK_TYPES.map(({ value, label }) => (
                        <label key={value} className="flex items-center gap-2 font-bold text-xl md:text-2xl hover:cursor-pointer">
                            {/* Custom-drawn radio: an outline in the text colour, and when checked an orange
                                dot inside it (the inset shadow, in the page background colour, makes the gap). */}
                            <input
                                type="radio"
                                name="networkType"
                                value={value}
                                checked={networkType === value}
                                onChange={() => handleNetworkChange(value)}
                                className="appearance-none shrink-0 w-5 h-5 md:w-6 md:h-6 rounded-full border-2 border-current hover:cursor-pointer
                                           checked:bg-orange-500 checked:shadow-[inset_0_0_0_3px_var(--color-gray-400)] dark:checked:shadow-[inset_0_0_0_3px_var(--color-gray-900)]
                                           focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
                            />
                            {label}
                        </label>
                    ))}
                </fieldset>
                <label className="font-bold italic text-xl md:text-2xl">Select Sensor Type: </label>
                {/* Both dropdowns share one grid cell. The invisible one holds the LoRa options so the cell
                    always takes the LoRa dropdown's width, and the real one stretches to fill it - so
                    the LoRaWAN dropdown is the same width as the LoRa one instead of shrinking. */}
                <div className="grid">
                    <select aria-hidden="true" tabIndex={-1} disabled className="invisible col-start-1 row-start-1 text-xl md:text-2xl border-2 rounded-lg p-1 px-2">
                        {SENSOR_OPTIONS.lora.map(({ value, label }) => (
                            <option key={value}>{label}</option>
                        ))}
                    </select>
                    <select className="col-start-1 row-start-1 w-full text-xl md:text-2xl border-2 rounded-lg p-1 px-2 hover:cursor-pointer text-center" name="sensorType" defaultValue={sensorType} value={sensorType} onChange={({target})=>setSensorType(target.value)} required>
                        <option value="" disabled hidden>Select Sensor</option>
                        {SENSOR_OPTIONS[networkType].map(({ value, label }) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                </div>
                {sensorType !== "" && <label className="font-bold italic text-xl md:text-2xl">Enter Location ID: </label>}
                {sensorType !== "" && <input className="border-2 text-lg md:text-2xl rounded-lg w-auto text-center" value={queryID} type='text' placeholder='Location ID' onChange={({target})=>setQueryID((target.value))} maxLength={4} required></input>}
                <button className="border-2 text-lg md:text-2xl rounded-lg pt-2 pb-2 pl-5 pr-5 cursor-pointer italic w-auto hover:cursor-pointer" type="submit">Search</button>
            </form>
        )
}