// Toilet Panel (Touchscreen, LoRa) packet decoding. The ATmega328P forwards what the panel or Pi
// sends it, so the layout depends on both. Bytes are read from the start, as the length varies:
//   [0..7]   panel ID   [8..11] sequence number   [12..] data
//
// Data (3 bytes) from the Pi's web app (submit() in SmartFeedback/WebApp/index.html, in the
// Toilet-Screen-Panel-ATmega328P-RaspberryPi repo) and from older panels:
//   [0] bit 7: 1 on older panels, 0 from the web app   bits 4 to 6: rating 1 to 5, 0 for a heartbeat
//       bits 0 to 3: faults 1 to 4
//   [1] bits 4 to 7: faults 5 to 8   (the rest, and [2], are for faults that no panel has)
// Data in firmware v1.4: [0] rating 1 to 5   [1] faults   [2] mode (0x00, 0xFF test, 0xAA heartbeat)
//
// Other packets:
//   Startup - no data, or 50 bytes from firmware v1.3. Always sequence number 1.
//   Sequence number FFFFFFFF - the Pi's own heartbeat, or a test payload from its setup page: time
//     (4 bytes) and the name of the script that sent it
//   Older firmware behind the current Pi app adds its own 12-byte header in front of the Pi's.

const HEADER = 12
const V13_LEN = 50 // firmware v1.3 always sends its whole buffer
const NO_SEQUENCE = 0xffffffff
const TEST_SCRIPT = "admin_server"

const FAULT_NAMES = {
    4: "Wet Floor",
    5: "Odour",
    6: "Dirty Urinal",
    7: "Dirty Cubicle",
    8: "Dirty Basin",
    9: "Bin is Full",
    10: "No Toilet Paper",
    11: "No Soap",
}

const toHex = (bytes) => bytes.map((b) => b.toString(16).toUpperCase().padStart(2, "0")).join("")
const u32 = (b, i) => b.slice(i, i + 4).reduce((n, v) => n * 256 + v, 0)

function decodeData([first, second, third]) {
    if (third === 0xaa && first === 0 && second === 0) return { event: "heartbeat" }
    if (first >= 1 && first <= 5 && (third === 0x00 || third === 0xff)) {
        return { event: "rating", rating: first, faults: faultNames(second), testMode: third === 0xff }
    }
    const rating = (first >> 4) & 0x07
    const faultBits = ((first & 0x0f) << 8) | second
    // Bits that no panel sets: the packet is corrupted. On older panels this mostly hits the last
    // two bytes, so the rating is kept but not the faults.
    const corrupted = third !== 0 || (second & 0x0f) !== 0
    if (rating > 5 || (corrupted && first < 0x80)) return { event: "unknown" }
    if (rating === 0) return { event: first === 0x80 || (first === 0 && second === 0) ? "heartbeat" : "unknown" }
    return { event: "rating", rating, faults: corrupted ? null : faultNames(faultBits), testMode: false }
}

function faultNames(bits) {
    const names = []
    for (let bit = 11; bit >= 0; bit--) {
        if (bits & (1 << bit)) names.push(FAULT_NAMES[bit] ?? `Unknown fault (bit ${bit})`)
    }
    return names
}

// `padded`: the data may be followed by leftovers of firmware v1.3's buffer
function decodeFrame(b, padded = b.length === V13_LEN) {
    const data = b.slice(HEADER)
    if (u32(b, 8) === NO_SEQUENCE) {
        return { event: String.fromCharCode(...data.slice(4)).startsWith(TEST_SCRIPT) ? "test" : "heartbeat" }
    }
    if (data.length === 0 || (b.length === V13_LEN && u32(b, 8) === 1)) return { event: "startup" }
    // The Pi's own frame inside: its panel ID starts with 00, which no rating does
    if (data.length >= HEADER + 3 && data[0] === 0) return decodeFrame(data, padded)
    if (data.length === 3 || padded) return decodeData(data)
    return { event: "unknown" }
}

// Decoded data for one LoRa record. `seq` is null when the packet has no sequence number, `faults`
// is null when they are unreadable, and `dataHex` is everything after the sequence number.
export function getTouchPacket(res) {
    const hex = typeof res.payload_raw === "string" ? res.payload_raw : ""
    const b = (hex.match(/[0-9a-f]{2}/gi) ?? []).map((h) => parseInt(h, 16))
    if (b.length < HEADER) return { event: "unknown", seq: null, dataHex: toHex(b.slice(8)) }
    const seq = u32(b, 8)
    return { ...decodeFrame(b), seq: seq === NO_SEQUENCE ? null : seq, dataHex: toHex(b.slice(HEADER)) }
}
