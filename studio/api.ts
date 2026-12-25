import type { Content } from '../src/content'

export type State = {
  rev: number
  content: Content
  draft: Content | null
  history: { rev: number; at: number }[]
}

export class ApiError extends Error {
  constructor(public code: string) {
    super(code)
  }
}

async function request(method: string, path: string, body?: unknown) {
  const blob = body instanceof Blob
  let res: Response
  try {
    res = await fetch(`/studio/api/${path}`, {
      method,
      headers:
        body === undefined
          ? {}
          : { 'Content-Type': blob ? body.type : 'application/json' },
      body: blob ? body : body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('offline')
  }
  if (!res.ok) {
    const { error } = await res
      .json()
      .then((j) => j as { error?: string })
      .catch(() => ({ error: '' }))
    throw new ApiError(error || 'server')
  }
  return res
}

export const get = async <T>(path: string) =>
  (await request('GET', path)).json() as Promise<T>
export const send = async <T>(method: string, path: string, body?: unknown) =>
  (await request(method, path, body)).json() as Promise<T>
export const render = async (content: Content, note: string) =>
  (await request('POST', 'render', { content, note })).text()

export const explain = (e: unknown) => {
  const code = e instanceof ApiError ? e.code : ''
  return (
    {
      offline: "Can't reach the site. Check your connection and try again.",
      signin: 'You were signed out. Sign in again to keep editing.',
      password: "That password isn't right.",
      code: 'This setup link has already been used or is incomplete.',
      locked: 'Too many attempts. Try again in 15 minutes.',
      size: 'That file is too big. The limit is 6 MB.',
      type: 'Use a JPG, PNG, WebP, AVIF or GIF image.',
      image: "That image couldn't be opened. Try a JPG or PNG.",
    }[code] ?? 'Something went wrong. Try again in a moment.'
  )
}

const hex = (bytes: ArrayBuffer | Uint8Array) =>
  Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')

export const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)))

/** The password never leaves the browser, only this slow hash of it does. */
export async function deriveKey(password: string, salt: string) {
  const text = new TextEncoder()
  const base = await crypto.subtle.importKey(
    'raw',
    text.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        hash: 'SHA-256',
        salt: text.encode(salt),
        iterations: 600_000,
      },
      base,
      256,
    ),
  )
}

/** Resizes in the browser so visitors never download a full camera photo. */
export async function upload(
  file: File,
  size: { width: number; height?: number },
) {
  let blob: Blob = file
  if (file.type !== 'image/gif') {
    const image = await createImageBitmap(file).catch(() => {
      throw new ApiError('image')
    })
    const { width, height } = size
    const scale = height
      ? Math.max(width / image.width, height / image.height)
      : Math.min(1, width / image.width)
    const w = height ? width : Math.round(image.width * scale)
    const h = height ?? Math.round(image.height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(
      image,
      (w - image.width * scale) / 2,
      (h - image.height * scale) / 2,
      image.width * scale,
      image.height * scale,
    )
    const encode = (type: string) =>
      new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.85))
    // Older Safari can't write WebP and quietly returns a PNG instead.
    const webp = await encode('image/webp')
    blob =
      webp?.type === 'image/webp'
        ? webp
        : ((await encode('image/jpeg')) ?? file)
  }
  const { url } = await send<{ url: string }>('POST', 'media', blob)
  return url
}
