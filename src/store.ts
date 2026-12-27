import { DurableObject } from 'cloudflare:workers'
import { nextAttempt, visitorOf, type Attempts } from './attempts'
import { DEFAULT_CONTENT, normalize, type Content } from './content'

export type Published = { rev: number; at: number; content: Content }
type Revision = { rev: number; at: number }
type Auth = { salt: string; keyHash: string }

const KEEP_REVISIONS = 30
const SESSION_MS = 30 * 24 * 60 * 60 * 1000

const hex = (bytes: ArrayBuffer | Uint8Array) =>
  Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
const sha256 = async (text: string) =>
  hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
const token = () => hex(crypto.getRandomValues(new Uint8Array(32)))

// Comparing hashes, so timing says nothing about the secret itself.
const matches = async (a: string, b: string) =>
  (await sha256(a)) === (await sha256(b))

/**
 * Source of truth for content, drafts, history and sign-in. There is exactly
 * one instance, so a save is always visible to the next read. Publishing
 * copies the content to KV, which is what visitors are served from.
 */
export class Studio extends DurableObject<Env> {
  private get kv() {
    return this.ctx.storage.kv
  }

  // Sign-in. The browser stretches the password (PBKDF2, 600k rounds) and
  // sends only the derived key. We store a hash of that key.

  auth() {
    const auth = this.kv.get<Auth>('auth')
    return { claimed: !!auth, salt: auth?.salt ?? '' }
  }

  async setup(code: string, salt: string, key: string, ip: string) {
    if (!this.attempt(ip)) return { error: 'locked' as const }
    const expected = this.env.SETUP_CODE
    const used = this.kv.get<string>('usedCode')
    const ok =
      !!expected &&
      (await matches(code, expected)) &&
      used !== (await sha256(expected))
    if (!ok) return { error: 'code' as const }
    this.kv.put('usedCode', await sha256(expected))
    this.kv.delete(`attempts:${visitorOf(ip)}`)
    return { token: await this.setPassword(salt, key) }
  }

  async login(key: string, ip: string) {
    if (!this.attempt(ip)) return { error: 'locked' as const }
    const auth = this.kv.get<Auth>('auth')
    if (!auth || !(await matches(await sha256(key), auth.keyHash)))
      return { error: 'password' as const }
    this.kv.delete(`attempts:${visitorOf(ip)}`)
    return { token: await this.startSession() }
  }

  async changePassword(current: string, salt: string, key: string, ip: string) {
    const check = await this.login(current, ip)
    if (check.error) return check
    return { token: await this.setPassword(salt, key) }
  }

  async session(value: string) {
    if (!value) return false
    const expires = this.kv.get<number>(`session:${await sha256(value)}`)
    return !!expires && expires > Date.now()
  }

  async logout(value: string) {
    this.kv.delete(`session:${await sha256(value)}`)
  }

  private async setPassword(salt: string, key: string) {
    this.kv.put<Auth>('auth', { salt, keyHash: await sha256(key) })
    // A new password signs out every other device.
    for (const [name] of [...this.kv.list({ prefix: 'session:' })])
      this.kv.delete(name)
    return this.startSession()
  }

  private async startSession() {
    const now = Date.now()
    for (const [name, expires] of [
      ...this.kv.list<number>({ prefix: 'session:' }),
    ])
      if (expires < now) this.kv.delete(name)
    const value = token()
    this.kv.put(`session:${await sha256(value)}`, now + SESSION_MS)
    return value
  }

  /**
   * Counts an attempt and says whether it may go ahead. Called before the
   * secret is checked, and deliberately not async.
   */
  private attempt(ip: string) {
    const now = Date.now()
    for (const [name, a] of [
      ...this.kv.list<Attempts>({ prefix: 'attempts:' }),
    ])
      if (a.until < now) this.kv.delete(name)
    const name = `attempts:${visitorOf(ip)}`
    const next = nextAttempt(this.kv.get<Attempts>(name), now)
    if (next) this.kv.put<Attempts>(name, next)
    return !!next
  }

  // Content

  state() {
    const live = this.kv.get<Published>('live')
    const history = [
      ...this.kv.list<Published>({ prefix: 'rev:', reverse: true }),
    ].map(([, r]): Revision => ({ rev: r.rev, at: r.at }))
    return {
      rev: live?.rev ?? 0,
      content: live?.content ?? DEFAULT_CONTENT,
      draft: this.kv.get<Content>('draft') ?? null,
      history,
    }
  }

  saveDraft(input: unknown) {
    if (input === null) this.kv.delete('draft')
    else this.kv.put('draft', normalize(input))
  }

  revision(rev: number) {
    return this.kv.get<Published>(revKey(rev))?.content ?? null
  }

  async publish(input: unknown, baseRev: number, force: boolean) {
    const current = this.kv.get<Published>('live')?.rev ?? 0
    if (baseRev !== current && !force) return { conflict: true as const }
    const next: Published = {
      rev: current + 1,
      at: Date.now(),
      content: normalize(input),
    }
    // Visitors' copy first: if this throws, nothing is recorded as published.
    await this.env.CONTENT.put('live', JSON.stringify(next))
    this.kv.put('live', next)
    this.kv.put(revKey(next.rev), next)
    this.kv.delete('draft')
    const revs = [...this.kv.list({ prefix: 'rev:', reverse: true })]
    for (const [name] of revs.slice(KEEP_REVISIONS)) this.kv.delete(name)
    return this.state()
  }
}

const revKey = (rev: number) => `rev:${String(rev).padStart(8, '0')}`
