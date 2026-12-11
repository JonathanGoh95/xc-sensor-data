// Some LoRaWAN sensors are identified by a device EUI (a long hex string) rather than the
// plain 4-digit location ID typed into the Search form. Map "sensorType + entered ID" to the
// actual device EUI the API expects here, instead of adding another if-block in Results.jsx.
//
// To add a new one: add a "sensorType": { "enteredID": "deviceEUI" } entry below.
const DEVICE_ID_OVERRIDES = {
  peopleMOKO: {
    "0001": "E8578BFFFF116096",
    "0002": "D18393FFFF84503F",
    "0003": "DDB4BEFFFF12C5D0",
    "0004": "FF68F5FFFF48098B",
    "0005": "C2F9C3FFFF53B013",
    "0006": "EDA258FFFF257476",
    "0007": "E96E7CFFFF8432B8",
    "0008": "E9560CFFFF0384CA",
    "0009": "EE54CCFFFF6D2B6D",
    "000A": "F109E7FFFF4F90B5",
    "000B": "E5A279FFFF0361D8",
  },
  // WISE-2410 vibration sensors: the entered ID is the WISE-2410-<n> name's suffix.
  vibration: {
    "0001": "74FE48FFFF8B4233",
    "0002": "74FE48FFFF8B42FF",
    "0003": "74FE48FFFF8B3EE0",
    "0004": "74FE48FFFF8B3E8D",
    "0007": "74FE48FFFFB21A98",
    "0008": "74FE48FFFFB1FA53",
    "0009": "74FE48FFFFB1FA68",
    "000A": "74FE48FFFFB1F988",
    "000B": "74FE48FFFFB1E8BB",
    "000C": "74FE48FFFFB1E5BF",
    "000D": "74FE48FFFFB1EA03",
    "000E": "74FE48FFFFB1FC19",
    "000F": "74FE48FFFFB21B12",
    "0010": "74FE48FFFFB1E8C0",
    "0012": "74FE48FFFFB1F7F1",
    "0013": "74FE48FFFFB0A980",
    "0014": "74FE48FFFFB1F813",
    "0015": "74FE48FFFFB1FA49",
  },
};

// Returns the overridden device ID for the given sensorType/paddedID pair, or paddedID
// unchanged if no override applies.
export function resolveDeviceID(sensorType, paddedID) {
  return DEVICE_ID_OVERRIDES[sensorType]?.[paddedID] ?? paddedID;
}

// The reverse of resolveDeviceID: the XC sensor ID (prefix + 00000000 + entered ID, e.g.
// 0001000000000001) for a DevEUI in the table, or undefined if the DevEUI isn't in it.
// prefix is the sensor type's VITE_* value.
export function sensorIdFor(sensorType, prefix, devEui) {
  const eui = devEui?.toUpperCase();
  const entry = Object.entries(DEVICE_ID_OVERRIDES[sensorType] ?? {}).find(([, v]) => v === eui);
  return entry ? `${prefix}00000000${entry[0]}` : undefined;
}

export default DEVICE_ID_OVERRIDES;
