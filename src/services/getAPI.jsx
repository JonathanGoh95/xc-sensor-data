import axios from "axios";

const BASE_URL = import.meta.env.VITE_BASE_URL ?? ''
const BASE_LORAWAN_URL = import.meta.env.VITE_LORAWAN_URL ?? ''

const api = async (sensorID,locationID) => {
    try{
        const query = await axios.get(`${BASE_URL}${sensorID}00000000${locationID}&latest_first=1`);
        return query.data;
    } catch(err){
        console.log("Error fetching API Data: ", err);
        throw err;
    }
}

const apiLORAWAN = async (sensorID) => {
    try{
        const query = await axios.get(`${BASE_LORAWAN_URL}${sensorID}&latest_first=1`); // VITE_LORAWAN_URL ends in "?dev_eui="
        return query.data;
    } catch(err){
        console.log("Error fetching LoRaWAN API Data: ", err);
        throw err;
    }
}

export {api, apiLORAWAN}