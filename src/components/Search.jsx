import { useEffect } from 'react'

export default function Search({handleSubmit,setQuery,queryID,setQueryID,sensorType,setSensorType}){
    useEffect(() => {
        if (sensorType === 'dwt') setQuery(import.meta.env.VITE_DWT)
        else if (sensorType === 'bin') setQuery(import.meta.env.VITE_BIN)
        else if (sensorType === 'ked') setQuery(import.meta.env.VITE_KED)
        else if (sensorType === 'light') setQuery(import.meta.env.VITE_LIGHT)
        else if (sensorType === 'people') setQuery(import.meta.env.VITE_PEOPLE)
        else if (sensorType === 'crowd') setQuery(import.meta.env.VITE_CROWD)
        else if (sensorType === 'pkt') setQuery(import.meta.env.VITE_PACKET)
        else if (sensorType === 'pH') setQuery(import.meta.env.VITE_PH)
        else if (sensorType === 'pHChlorine') setQuery(import.meta.env.VITE_PH_CHLORINE)
        else if (sensorType === 'water') setQuery(import.meta.env.VITE_WATER)
        else if (sensorType === 'soil') setQuery(import.meta.env.VITE_SOIL)
        else if (sensorType === 'float') setQuery(import.meta.env.VITE_FLOAT)
        else if (sensorType === 'leak') setQuery(import.meta.env.VITE_LEAK)
        else if (sensorType === 'ammonia') setQuery(import.meta.env.VITE_AMMONIA)
        else if (sensorType === 'iaq') setQuery(import.meta.env.VITE_IAQ)
        else if (sensorType === 'touch') setQuery(import.meta.env.VITE_TOUCH)
        else if (sensorType === 'vibration') setQuery(import.meta.env.VITE_VIBRATION)
        else if (sensorType === 'energy') setQuery(import.meta.env.VITE_ENERGY)
        else setQuery('')
    }, [sensorType, setQuery])

    return(
            <form className="flex flex-col items-center justify-center gap-4 mt-6 px-4 md:px-0" onSubmit={handleSubmit}>
                <label className="font-bold italic text-xl md:text-2xl">Select Sensor Type: </label>
                <select className="text-xl md:text-2xl border-2 rounded-lg p-1 px-2 hover:cursor-pointer text-center" name="sensorType" defaultValue={sensorType} value={sensorType} onChange={({target})=>setSensorType(target.value)} required>
                    <option value="" disabled hidden>Select Sensor</option>
                    <option value="pkt">Packet Sender</option>
                    <option value="vibration">Vibration Sensor (LoRaWAN)</option>
                    <option value="peopleMOKO">People Counter (LoRaWAN)</option>
                    <option value="energy">Energy Monitor</option>
                    <option value="dwt">DWT Sensor</option>
                    <option value="bin">Bin Sensor</option>
                    {/* <option value="ked">KED Sensor</option> */}
                    <option value="people">People Counter</option>
                    <option value="crowd">Crowd Counter</option>
                    <option value="pH">pH Sensor</option>
                    <option value="pHChlorine">pH + Chlorine Sensor</option>
                    <option value="water">Waterflow Sensor</option>
                    <option value="soil">Soil Sensor</option>
                    <option value="float">Float Switch Sensor</option>
                    <option value="leak">Leak Sensor</option>
                    <option value="ammonia">Ammonia Sensor</option>
                    <option value="touch">Toilet Panel (Touchscreen)</option>
                    <option value="iaq">IAQ Sensor</option>
                    <option value="light">Light Sensor</option>
                </select>
                {sensorType !== "" && <label className="font-bold italic text-xl md:text-2xl">Enter Location ID: </label>}
                {sensorType !== "" && <input className="border-2 text-lg md:text-2xl rounded-lg w-auto text-center" value={queryID} type='text' placeholder='Location ID' onChange={({target})=>setQueryID((target.value))} maxLength={4} required></input>}
                <button className="border-2 text-lg md:text-2xl rounded-lg pt-2 pb-2 pl-5 pr-5 cursor-pointer italic w-auto hover:cursor-pointer" type="submit">Search</button>
            </form>
        )
}