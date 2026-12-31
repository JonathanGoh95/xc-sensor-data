// The design, item names and fault names of each touchscreen panel (LoRaWAN). An uplink doesn't say
// which design it is from, and only has item and fault numbers, so they have to be listed here.
//
// To add a new one: add an "enteredID": { ... } entry below, with the ID as 4 characters.
//   template:
//     1 - Rating + Faults (Gen 1, Traditional; also the legacy panels)
//     2 - Item + Rating + Faults (Gen 2)
//     3 - Item + Rating (Gen 2, no faults)
//   faults: the names of faults 1, 2, 3... in order. Go by the numbers in the panel's web app, as the
//     buttons on the screen can be in another order (FFFF's are 1, 4, 2, 5 then 8, 3, 6, 7). A fault
//     without a name is shown as its number.
//   items (Templates 2 and 3, instead of faults): items 0, 1, 2... in order, each with its name and,
//     for Template 2, its own faults, as fault 1 can mean something else for every item.
// A panel that isn't listed shows the readings of every template.
const PANELS = {
  "0080": {
    template: 1,
    faults: ["Gym", "Kids Play Area", "Work Area", "Seaview Lounge", "Sky Dining", "Clubhouse", "Open Kitchen", "L14 Toilet"],
  },
  "0FFF": {
    template: 2,
    items: [
      { name: "Clubhouse", faults: ["Carpet Dirty", "Lights Not Working", "Window Dirty", "Broken / Damaged Furnitures"] },
      { name: "Gym", faults: ["Broken Equipment", "Lights Not Working", "Aircon Not Working", "Dirty"] },
      { name: "Swimming Pool", faults: ["Dirty", "Equipment Broken"] },
    ],
  },
  "FFFF": {
    template: 1,
    faults: ["No Soap", "No Toilet Paper", "Bin is Full", "Dirty Basin", "Dirty Cubicle", "Dirty Urinal", "Odour", "Wet Floor"],
  },
};

// The entry of the panel with this DevEUI (prefix + 00000000 + entered ID), or undefined
export function panelFor(devEui) {
  return PANELS[devEui?.slice(-4).toUpperCase()];
}
