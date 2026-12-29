// Running monthly totals for the Energy Monitor and Waterflow Sensor views, shown beside the
// link-quality figures. A page shows the total of each month its packets fall in. That is always the
// whole month (so far, for the current one), so every page within a month shows the same value.

const RECORD_LIMIT = 5000 // the API returns no more than this, so older records may be missing

const receivedAt = (res) => new Date(res.created_at ?? res.timestamp * 1000)
const monthOf = (date) => date.getFullYear() * 12 + date.getMonth()
const monthName = (month) => new Date(Math.floor(month / 12), month % 12).toLocaleString("en-US", { month: "short" })
const formatAmount = (amount) => amount?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? "-"

// Usage functions: called with every record, oldest first, and return how much that record adds, or
// null if it carries no reading.

// Meters report a running kWh total, so each reading adds its difference from the meter's previous
// one. `readMeter` returns a record's { meter, kwh }, or null.
export function energyUsage(readMeter) {
    const meters = new Map()
    return (res) => {
        const reading = readMeter(res)
        if (!reading) return null
        const { meter, kwh } = reading
        const previous = meters.get(meter)
        if (!previous) {
            meters.set(meter, { kwh, lower: null })
            return 0
        }
        if (kwh >= previous.kwh) {
            meters.set(meter, { kwh, lower: null })
            return kwh - previous.kwh
        }
        // A total can't go down: ignore a single lower reading as wrong. If the next one continues
        // from it, the meter was replaced or reset, so carry on from there.
        if (previous.lower === null || kwh < previous.lower) {
            previous.lower = kwh
            return 0
        }
        meters.set(meter, { kwh, lower: null })
        return kwh - previous.lower
    }
}

// Each water packet carries only the litres since the packet before it, so they add up. A LoRa
// packet heard by two gateways is stored twice in a row and counts once. LoRaWAN records have no
// payload_raw, and TTN already merges the gateways.
export function waterUsage(readLitres) {
    let previous = null
    return (res) => {
        const repeated = res.payload_raw !== undefined && res.payload_raw === previous
        previous = res.payload_raw
        const litres = readLitres(res)
        return repeated && litres !== null ? 0 : litres
    }
}

// The text to show, e.g. "Dec 2026: 368.53 kWh" or, for a page across two months, "Dec/Jan 2026/2027:
// 368.53/12.10 kWh". Null if the page's months have no readings. `records` is every loaded record
// and `pageItems` the ones on the page, both newest first.
export function monthlyTotals(records, pageItems, usageOf, unit) {
    const totals = new Map()
    for (let i = records.length - 1; i >= 0; i--) {
        const used = usageOf(records[i])
        if (used === null) continue
        const month = monthOf(receivedAt(records[i]))
        totals.set(month, (totals.get(month) ?? 0) + used)
    }

    const months = [...new Set(pageItems.map((res) => monthOf(receivedAt(res))))].sort((a, b) => a - b)
    if (!months.some((month) => totals.has(month))) return null
    const years = [...new Set(months.map((month) => Math.floor(month / 12)))]
    const text = `${months.map(monthName).join("/")} ${years.join("/")}: ${months.map((month) => formatAmount(totals.get(month))).join("/")} ${unit}`

    // The start of the first month was cut off, so its total only covers part of it
    const oldest = receivedAt(records[records.length - 1])
    const cutOff = records.length >= RECORD_LIMIT && monthOf(oldest) === months[0]
    return cutOff ? `${text} (from ${oldest.getDate()} ${monthName(months[0])})` : text
}
