const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')

/** "Mar 2026", "March 2026", "2026-03" or "Present" as a month count. */
export function parseMonth(text: string, now = new Date()): number | null {
  const t = text.trim().toLowerCase()
  if (/^(present|now|current|today)$/.test(t))
    return now.getUTCFullYear() * 12 + now.getUTCMonth()
  const iso = /^(\d{4})-(\d{1,2})$/.exec(t)
  if (iso && +iso[2] >= 1 && +iso[2] <= 12) return +iso[1] * 12 + +iso[2] - 1
  const named = /^([a-z]{3})[a-z]*\.?\s+(\d{4})$/.exec(t)
  if (!named) return null
  const month = MONTHS.indexOf(named[1])
  return month < 0 ? null : +named[2] * 12 + month
}

export const isOngoing = (text: string) =>
  /^(present|now|current|today)$/i.test(text.trim())

/** Counts both the first and last month, the way LinkedIn does. */
export function duration(from: number, to: number) {
  const total = Math.max(1, to - from + 1)
  const years = Math.floor(total / 12)
  const months = total % 12
  return [
    years && `${years} yr${years > 1 ? 's' : ''}`,
    months && `${months} mo${months > 1 ? 's' : ''}`,
  ]
    .filter(Boolean)
    .join(' ')
}

export type Span = { from: number; to: number }

/** Lays dated items out on one shared axis. Items it can't date are null. */
export function timeline(
  items: { start: string; end: string }[],
  now = new Date(),
) {
  const spans = items.map((item): Span | null => {
    const from = parseMonth(item.start, now)
    const to = parseMonth(item.end || item.start, now)
    return from === null || to === null || to < from ? null : { from, to }
  })
  const known = spans.filter((s) => s !== null)
  if (known.length === 0) return null
  const from = Math.min(...known.map((s) => s.from))
  const to = Math.max(...known.map((s) => s.to)) + 1
  const pct = (month: number) => ((month - from) / (to - from)) * 100
  const years: { year: number; at: number }[] = []
  for (let y = Math.ceil(from / 12); y * 12 < to; y++)
    years.push({ year: y, at: pct(y * 12) })
  return { spans, from, to, pct, years }
}
