import { lorawanMeta, payloadBytes } from "./lorawanRecord"
import DEVICE_ID_OVERRIDES from "./deviceIdOverrides"

// Link-quality figures for the page on screen, shown under the refresh controls: how many packets
// never arrived, and (LoRaWAN only, LoRa records carry no radio readings) the spreading factors and
// coding rates used and the average RSSI/SNR.

const NEAR = 10           // a number this close to a counter's newest one belongs to that counter
const STALE_AFTER = 50    // packets without a match before a counter counts as stopped
const CONFIRMED = 3       // distinct numbers needed before a counter is trusted

// Sensors whose missed packets are counted from the time between packets instead of the frame
// counter. They send a reading on a fixed schedule, but their frame counter also goes up for uplinks
// that aren't readings (MAC-only uplinks, retries), so its gaps aren't missed readings. Leave out
// sensors that send on events (leak, float, touchscreen): a missed event leaves no gap in time.
const INTERVAL_SENSORS = ["peopleMOKO", "vibration"]
const INTERVAL_EUIS = new Set(INTERVAL_SENSORS.flatMap((type) => Object.values(DEVICE_ID_OVERRIDES[type])))

const NEARBY = 50         // packets either side of the page used to work out the interval
const MIN_STEPS = 3       // equal steps needed before the interval is trusted

const isLoRaWAN = (res) => res.dev_eui !== undefined

// LoRa Energy Monitor frames in the compact (LoRaWAN) format have no sequence number of their own.
const isCompactEnergy = (hex) => hex.startsWith("000E") && (hex.length === 84 || hex.length === 34)

// The packet's sequence number, or null if it has none. LoRaWAN uses the frame counter, which the
// backend leaves blank when it is 0 (the first uplink after a join); every LoRa payload starts with
// an 8-byte sensor ID followed by the 4-byte sequence number.
function sequenceOf(res) {
    if (isLoRaWAN(res)) return res.f_cnt ?? 0
    const hex = typeof res.payload_raw === "string" ? res.payload_raw.toUpperCase() : ""
    if (isCompactEnergy(hex)) return res.f_cnt ?? null
    const seq = parseInt(hex.slice(16, 24), 16)
    return Number.isNaN(seq) ? null : seq
}

// Counts the sequence numbers missing between the packets at positions `from` to `to` (inclusive) of
// `numbers`, which is every loaded packet, oldest first (null = no sequence number, ignored). The
// rest of the list isn't counted, but is needed to recognise the cases below.
//
// Adding up the jumps between neighbours would be far off on real data: counters restart when a
// device reboots, some packets hold a corrupted number, buffered packets arrive late and in reverse,
// and two devices can share one ID. So each number is matched to the counter ("run") it continues,
// and only the holes inside a run count. A number that fits no run starts a new one: a reboot grows
// into a run of its own, while a corrupted number stays alone and adds nothing.
export function countMissed(numbers, from = 0, to = numbers.length - 1) {
    const runs = []
    numbers.forEach((seq, i) => {
        if (seq === null) return
        let best = null
        let bestCost = Infinity
        for (const run of runs) {
            const stale = i - run.last > STALE_AFTER
            if (stale && run.seen.size < CONFIRMED) continue
            const step = seq - run.max
            const follows = step > 0 && step <= NEAR
            // 0 and 1 are where a rebooted counter starts, so they are never late packets
            const lateOrRepeat = step === 0 || (step < 0 && step >= -NEAR && seq > 1)
            if (!follows && !lateOrRepeat) continue
            const cost = Math.abs(step) + (stale ? NEAR : 0)
            if (cost <= bestCost) { best = run; bestCost = cost }
        }
        if (best) {
            best.seen.set(seq, [...(best.seen.get(seq) ?? []), i])
            best.min = Math.min(best.min, seq)
            best.max = Math.max(best.max, seq)
            best.last = i
        } else {
            // Remember which counter was running, in case this turns out to be an outage
            const previous = runs.filter((run) => run.seen.size > 1).sort((a, b) => b.last - a.last)[0]
            runs.push({ seen: new Map([[seq, [i]]]), min: seq, max: seq, first: i, last: i, previous })
        }
    })

    // Was sequence number `seq` of `run` received by one of the packets being counted?
    const inRange = (run, seq) => run.seen.get(seq).some((i) => i >= from && i <= to)

    let missed = 0
    for (const run of runs) {
        const received = [...run.seen.keys()].sort((a, b) => a - b)
        for (let k = 1; k < received.length; k++) {
            const gap = received[k] - received[k - 1] - 1
            if (gap && inRange(run, received[k - 1]) && inRange(run, received[k])) missed += gap
        }
        // A bigger jump than NEAR is a real outage once the counter carries on from the higher
        // number and the old one never comes back.
        const { previous } = run
        if (previous && run.seen.size >= CONFIRMED && run.min > previous.max && previous.last < run.first
            && inRange(previous, previous.max) && inRange(run, run.min)) missed += run.min - previous.max - 1
    }
    return missed
}

// A scheduled reading, not a MAC-only uplink or one of the People Counter's other messages
const isReading = (res) => payloadBytes(res) !== null
    && (res.decoded_payload?.payloadType ?? "heartbeat") === "heartbeat"

// Seconds between each packet and the next, for `times` oldest first
const stepsOf = (times) => times.slice(1).map((t, i) => t - times[i])

// The sending interval in seconds: the most common step between packets, to the nearest minute, or
// null if no step is common enough. Missed packets only make some steps longer, so this holds up
// under heavy loss, where an average or median would drift towards a multiple of the interval.
export function sendingInterval(times) {
    const counts = new Map()
    for (const step of stepsOf(times)) {
        const minutes = Math.round(step / 60)
        if (minutes > 0) counts.set(minutes, (counts.get(minutes) ?? 0) + 1)
    }
    const [minutes, count] = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] ?? [0, 0]
    return count >= MIN_STEPS ? minutes * 60 : null
}

// Counts the readings due but not received between the first and last of `times` (oldest first).
// Repeats and retries arrive well within one interval, so they add nothing.
export function countMissedByInterval(times, interval) {
    return stepsOf(times).reduce((sum, step) => sum + Math.max(0, Math.round(step / interval) - 1), 0)
}

// { missed, interval } for a page of an INTERVAL_SENSORS device, or null for any other sensor or
// when the interval can't be worked out.
function missedByInterval(records, pageItems) {
    if (!INTERVAL_EUIS.has(pageItems[0].dev_eui?.toUpperCase())) return null
    const readingTimes = (list) => list.filter(isReading).map((res) => res.timestamp).reverse()
    const first = records.indexOf(pageItems[0])
    const last = records.indexOf(pageItems[pageItems.length - 1])
    // Only packets near the page, as the interval may have been changed since older ones were sent
    const interval = sendingInterval(readingTimes(records.slice(Math.max(0, first - NEARBY), last + NEARBY + 1)))
    return interval && { missed: countMissedByInterval(readingTimes(pageItems), interval), interval }
}

// The different values among `values`, smallest first, e.g. "8, 9, 10", or null if there are none
const distinct = (values) => [...new Set(values)]
    .filter((v) => v !== "-")
    .sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }))
    .join(", ") || null

const average = (values) => values.reduce((sum, v) => sum + v, 0) / values.length

// `records` is the API's data array, newest first. Pass it unfiltered: uplinks a page hides (e.g.
// MAC-only ones) still use up a frame counter and would look like missed packets. `pageItems` are
// the records on the page, in the same order.
//   missed - packets missed on this page, or null when some of its packets have no sequence number
//   interval - the sending interval in seconds `missed` is based on, or null if it is based on
//     sequence numbers (the frame counter for LoRaWAN)
//   spreadingFactor, codingRate - every value used on this page, or null without any (LoRa)
//   signal - { rssi, snr } averages over the page's cards, or null without readings
export function packetStats(records, pageItems) {
    const numbers = records.map(sequenceOf).reverse()
    const from = records.length - 1 - records.indexOf(pageItems[pageItems.length - 1])
    const to = records.length - 1 - records.indexOf(pageItems[0])
    const byInterval = missedByInterval(records, pageItems)
    const bySequence = () => numbers.slice(from, to + 1).includes(null) ? null : countMissed(numbers, from, to)
    const readings = pageItems
        .map((res) => res.gateways?.[0])
        .filter((gw) => Number.isFinite(gw?.rssi) && Number.isFinite(gw?.snr))
    const radio = pageItems.filter(isLoRaWAN).map(lorawanMeta)
    return {
        missed: byInterval ? byInterval.missed : bySequence(),
        interval: byInterval?.interval ?? null,
        spreadingFactor: distinct(radio.map((m) => m.spreadingFactor)),
        codingRate: distinct(radio.map((m) => m.codingRate)),
        signal: readings.length
            ? { rssi: average(readings.map((gw) => gw.rssi)), snr: average(readings.map((gw) => gw.snr)) }
            : null,
    }
}
