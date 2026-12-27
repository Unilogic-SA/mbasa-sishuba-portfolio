// Limits how often one visitor can try to sign in to the Studio.

export type Attempts = { count: number; until: number }

export const MAX_ATTEMPTS = 8
export const LOCK_MS = 15 * 60 * 1000

/**
 * Who a sign-in attempt counts against. A home or phone connection owns a
 * whole /64 block of IPv6 addresses, so those count as one visitor.
 */
export function visitorOf(ip: string) {
  if (!ip.includes(':') || ip.includes('.')) return ip
  const [head, tail] = ip.toLowerCase().split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const gap = tail === undefined ? 0 : 8 - left.length - right.length
  const zeros = Array<string>(Math.max(0, gap)).fill('0')
  return [...left, ...zeros, ...right]
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ''))
    .join(':')
}

/** The record after one more attempt, or null when there are none left. */
export function nextAttempt(last: Attempts | undefined, now: number) {
  const count = last && last.until > now ? last.count : 0
  if (count >= MAX_ATTEMPTS) return null
  return { count: count + 1, until: now + LOCK_MS }
}
