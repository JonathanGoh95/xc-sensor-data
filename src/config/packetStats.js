import { lorawanMeta } from "./lorawanRecord"

// Link-quality figures for the page on screen, shown under the refresh controls: how many packets
// never arrived, and (LoRaWAN only, LoRa records carry no radio readings) the spreading factors and
// coding rates used and the average RSSI/SNR.

const NEAR = 10           // a number this close to a counter's newest one belongs to that counter
const STALE_AFTER = 50    // packets without a match before a counter counts as stopped
const CONFIRMED = 3       // distinct numbers needed before a counter is trusted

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
//   spreadingFactor, codingRate - every value used on this page, or null without any (LoRa)
//   signal - { rssi, snr } averages over the page's cards, or null without readings
export function packetStats(records, pageItems) {
    const numbers = records.map(sequenceOf).reverse()
    const from = records.length - 1 - records.indexOf(pageItems[pageItems.length - 1])
    const to = records.length - 1 - records.indexOf(pageItems[0])
    const readings = pageItems
        .map((res) => res.gateways?.[0])
        .filter((gw) => Number.isFinite(gw?.rssi) && Number.isFinite(gw?.snr))
    const radio = pageItems.filter(isLoRaWAN).map(lorawanMeta)
    return {
        missed: numbers.slice(from, to + 1).includes(null) ? null : countMissed(numbers, from, to),
        spreadingFactor: distinct(radio.map((m) => m.spreadingFactor)),
        codingRate: distinct(radio.map((m) => m.codingRate)),
        signal: readings.length
            ? { rssi: average(readings.map((gw) => gw.rssi)), snr: average(readings.map((gw) => gw.snr)) }
            : null,
    }
}
