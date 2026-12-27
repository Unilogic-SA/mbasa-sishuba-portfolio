import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { raw } from 'hono/html'
import { DEFAULT_CONTENT, normalize, safeUrl, type Content } from './content'
import { isOngoing } from './dates'
import {
  BUILD_ID,
  SCRIPT_HASHES,
  STUDIO_CSS_URL,
  STUDIO_JS_URL,
  THEME_JS,
} from './generated'
import { toText } from './plain'
import { Studio, type Published } from './store'
import { Home } from './views/home'
import { NotePage, NotFound } from './views/note'
import { Document, Page, previewEdit } from './views/page'

export { Studio }

type App = { Bindings: Env }
type Ctx = Context<App>

const COOKIE = 'studio'
const app = new Hono<App>()

const csp = (extra: Record<string, string> = {}) =>
  Object.entries({
    'default-src': "'none'",
    'script-src': `'self' ${SCRIPT_HASHES}`,
    'style-src': "'self' 'unsafe-inline'",
    'img-src': "'self' https: data: blob:",
    'connect-src': "'self'",
    'base-uri': "'none'",
    'form-action': "'self'",
    'frame-ancestors': "'none'",
    ...extra,
  })
    .map(([k, v]) => `${k} ${v}`)
    .join('; ')

app.use(async (c, next) => {
  await next()
  const h = c.res.headers
  h.set('Strict-Transport-Security', 'max-age=31536000')
  h.set('X-Content-Type-Options', 'nosniff')
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  h.set('Cross-Origin-Opener-Policy', 'same-origin')
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  if (!h.has('Content-Security-Policy')) h.set('Content-Security-Policy', csp())
  if (c.req.path.startsWith('/studio')) {
    h.set('Cache-Control', 'no-store')
    h.set('X-Robots-Tag', 'noindex')
  }
})

// Public site

async function live(c: Ctx) {
  const found = await c.env.CONTENT.get<Published>('live', {
    type: 'json',
    cacheTtl: 60,
  })
  return {
    rev: found?.rev ?? 0,
    content: found ? normalize(found.content) : DEFAULT_CONTENT,
  }
}

const originOf = (c: Ctx, content: Content) =>
  content.site.url || new URL(c.req.url).origin

/** Answers 304 when the browser already has this exact page. */
async function page(
  c: Ctx,
  rev: number,
  render: () => Response | Promise<Response>,
) {
  // The day is included because the timeline and footer depend on the date.
  const day = new Date().toISOString().slice(0, 10)
  const etag = `W/"${BUILD_ID}-${rev}-${day}"`
  const headers = {
    ETag: etag,
    'Cache-Control': 'public, max-age=0, must-revalidate',
    Vary: 'User-Agent, Accept-Encoding',
  }
  if (c.req.header('If-None-Match') === etag) return c.body(null, 304, headers)
  const res = await render()
  for (const [k, v] of Object.entries(headers)) res.headers.set(k, v)
  return res
}

const visibleNotes = (content: Content) => content.notes.filter((n) => !n.draft)

/** What the command menu needs to know, embedded in the page. */
const paletteData = (content: Content) => ({
  email: content.site.email,
  extras: content.site.extras,
  sections: content.sections
    .filter((s) => !s.hidden && s.title)
    .filter((s) => s.type !== 'notes' || visibleNotes(content).length > 0)
    .map((s) => ({ id: s.id, title: s.title })),
  notes: visibleNotes(content).map((n) => ({ slug: n.slug, title: n.title })),
  links: content.sections.flatMap((s) =>
    s.type === 'connect' && !s.hidden
      ? s.items
          .map((l) => ({ label: l.label, link: safeUrl(l.link) }))
          .filter((l) => l.link)
      : [],
  ),
})

function person(content: Content, origin: string) {
  const { site } = content
  const links = paletteData(content).links.map((l) => l.link)
  const job = content.sections
    .flatMap((s) => (s.type === 'work' && !s.hidden ? s.items : []))
    .find((i) => isOngoing(i.end))
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: site.name,
    jobTitle: site.role,
    description: site.description,
    url: origin,
    image: site.avatar ? new URL(site.avatar, origin).href : undefined,
    sameAs: links.filter((l) => l.startsWith('http')),
    worksFor: job && { '@type': 'Organization', name: job.company },
  }
}

const isTerminal = (c: Ctx) =>
  /^(curl|wget|httpie|xh)\b/i.test(c.req.header('User-Agent') ?? '')

app.get('/', async (c) => {
  const { rev, content } = await live(c)
  const origin = originOf(c, content)
  const now = new Date()
  if (isTerminal(c))
    return c.text(toText(content, origin, now), 200, { Vary: 'User-Agent' })
  return page(c, rev, () =>
    c.html(
      <Document
        content={content}
        origin={origin}
        path="/"
        jsonLd={person(content, origin)}
        palette={paletteData(content)}
      >
        <Page content={content} home year={now.getFullYear()}>
          <Home content={content} now={now} />
        </Page>
      </Document>,
    ),
  )
})

app.get('/plain.txt', async (c) => {
  const { content } = await live(c)
  return c.text(toText(content, originOf(c, content), new Date()))
})

app.get('/blog/:slug', async (c) => {
  const { rev, content } = await live(c)
  const slug = c.req.param('slug')
  const note = visibleNotes(content).find((n) => n.slug === slug)
  if (!note) return notFound(c)
  return page(c, rev, () =>
    c.html(
      <Document
        content={content}
        title={note.title}
        description={note.description}
        origin={originOf(c, content)}
        path={`/blog/${note.slug}`}
        note
        palette={paletteData(content)}
      >
        <Page content={content} year={new Date().getFullYear()}>
          <NotePage note={note} />
        </Page>
      </Document>,
    ),
  )
})

app.get('/blog', (c) => c.redirect('/', 302))

app.get('/robots.txt', async (c) => {
  const { content } = await live(c)
  return c.text(
    `User-agent: *\nAllow: /\nDisallow: /studio\n\nSitemap: ${originOf(c, content)}/sitemap.xml\n`,
  )
})

app.get('/sitemap.xml', async (c) => {
  const { content } = await live(c)
  const origin = originOf(c, content)
  const urls = [
    `<url><loc>${origin}/</loc></url>`,
    ...visibleNotes(content).map(
      (n) =>
        `<url><loc>${origin}/blog/${n.slug}</loc>${n.date && `<lastmod>${n.date}</lastmod>`}</url>`,
    ),
  ]
  return c.body(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`,
    200,
    { 'Content-Type': 'application/xml' },
  )
})

const MEDIA_TYPES: Record<string, string> = {
  webp: 'image/webp',
  jpg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  avif: 'image/avif',
}

app.get('/media/:file{[a-f0-9]{24}\\.[a-z]+}', async (c) => {
  const file = c.req.param('file')
  const type = MEDIA_TYPES[file.split('.')[1]]
  const body =
    type &&
    (await c.env.CONTENT.get(`media:${file}`, {
      type: 'stream',
      cacheTtl: 86400,
    }))
  if (!body) return notFound(c)
  return c.body(body, 200, {
    'Content-Type': type,
    'Cache-Control': 'public, max-age=31536000, immutable',
  })
})

async function notFound(c: Ctx) {
  const { content } = await live(c)
  c.status(404)
  return c.html(
    <Document
      content={content}
      title="Not found"
      origin={originOf(c, content)}
      path={c.req.path}
      noindex
      palette={paletteData(content)}
    >
      <Page content={content} year={new Date().getFullYear()}>
        <NotFound />
      </Page>
    </Document>,
  )
}
app.notFound(notFound)

// Studio: the editor at /studio

const studio = (c: Ctx) =>
  c.env.STUDIO.get(c.env.STUDIO.idFromName('main'), { locationHint: 'afr' })

const ipOf = (c: Ctx) => c.req.header('CF-Connecting-IP') ?? 'local'

const signedIn = (c: Ctx) => studio(c).session(getCookie(c, COOKIE) ?? '')

const signIn = (c: Ctx, token: string) =>
  setCookie(c, COOKIE, token, {
    path: '/studio',
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    maxAge: 30 * 24 * 60 * 60,
  })

app.get('/studio', (c) => {
  c.header(
    'Content-Security-Policy',
    csp({ 'frame-src': "'self'", 'frame-ancestors': "'none'" }),
  )
  return c.html(
    <>
      {raw('<!doctype html>')}
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>Studio</title>
          <meta name="robots" content="noindex" />
          <meta name="color-scheme" content="light dark" />
          <script>{raw(THEME_JS)}</script>
          <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
          <link rel="stylesheet" href={STUDIO_CSS_URL} />
          <script type="module" src={STUDIO_JS_URL} />
        </head>
        <body class="bg-white tracking-tight text-zinc-950 antialiased dark:bg-zinc-950 dark:text-zinc-50">
          <div id="app" />
        </body>
      </html>
    </>,
  )
})

app.use('/studio/api/*', async (c, next) => {
  // Other Workers on the same account subdomain count as same-site, so
  // SameSite cookies alone are not enough.
  if (c.req.method !== 'GET') {
    if (c.req.header('Origin') !== new URL(c.req.url).origin)
      return c.json({ error: 'origin' }, 403)
  }
  const open = ['/auth', '/setup', '/login'].some(
    (p) => c.req.path === `/studio/api${p}`,
  )
  if (!open && !(await signedIn(c))) return c.json({ error: 'signin' }, 401)
  await next()
})
app.use(
  '/studio/api/*',
  bodyLimit({
    maxSize: 6 * 1024 * 1024,
    onError: (c) => c.json({ error: 'size' }, 413),
  }),
)

const HEX = /^[a-f0-9]{32,128}$/
const body = (c: Ctx) => c.req.json<Record<string, unknown>>()
const isHex = (v: unknown): v is string => typeof v === 'string' && HEX.test(v)

app.get('/studio/api/auth', async (c) => {
  const [auth, ok] = await Promise.all([studio(c).auth(), signedIn(c)])
  return c.json({ ...auth, signedIn: ok })
})

app.post('/studio/api/setup', async (c) => {
  const { code, salt, key } = await body(c)
  if (typeof code !== 'string' || !isHex(salt) || !isHex(key))
    return c.json({ error: 'code' }, 400)
  const res = await studio(c).setup(code, salt, key, ipOf(c))
  if (!res.token) return c.json(res, 403)
  signIn(c, res.token)
  return c.json({ ok: true })
})

app.post('/studio/api/login', async (c) => {
  const { key } = await body(c)
  if (!isHex(key)) return c.json({ error: 'password' }, 400)
  const res = await studio(c).login(key, ipOf(c))
  if (!res.token) return c.json(res, 403)
  signIn(c, res.token)
  return c.json({ ok: true })
})

app.post('/studio/api/password', async (c) => {
  const { current, salt, key } = await body(c)
  if (!isHex(current) || !isHex(salt) || !isHex(key))
    return c.json({ error: 'password' }, 400)
  const res = await studio(c).changePassword(current, salt, key, ipOf(c))
  if (!res.token) return c.json(res, 403)
  signIn(c, res.token)
  return c.json({ ok: true })
})

app.post('/studio/api/logout', async (c) => {
  await studio(c).logout(getCookie(c, COOKIE) ?? '')
  deleteCookie(c, COOKIE, { path: '/studio' })
  return c.json({ ok: true })
})

app.get('/studio/api/state', async (c) => c.json(await studio(c).state()))

app.put('/studio/api/draft', async (c) => {
  await studio(c).saveDraft(await c.req.json())
  return c.json({ ok: true })
})

app.post('/studio/api/publish', async (c) => {
  const { content, rev, force } = await body(c)
  const res = await studio(c).publish(content, Number(rev), force === true)
  return 'conflict' in res ? c.json({ error: 'conflict' }, 409) : c.json(res)
})

app.get('/studio/api/revision/:rev', async (c) => {
  const content = await studio(c).revision(Number(c.req.param('rev')))
  return content ? c.json(content) : c.json({ error: 'missing' }, 404)
})

app.post('/studio/api/media', async (c) => {
  const type = c.req.header('Content-Type') ?? ''
  const ext = Object.keys(MEDIA_TYPES).find((k) => MEDIA_TYPES[k] === type)
  if (!ext) return c.json({ error: 'type' }, 415)
  const bytes = await c.req.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const hash = Array.from(digest.slice(0, 12), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
  const file = `${hash}.${ext}`
  await c.env.CONTENT.put(`media:${file}`, bytes)
  return c.json({ url: `/media/${file}` })
})

/** Draft content rendered with the same components as the live site. */
function previewBody(content: Content, noteId: string) {
  const now = new Date()
  const index = content.notes.findIndex((n) => n.id === noteId)
  return (
    <Page
      content={content}
      home={index < 0}
      year={now.getFullYear()}
      edit={previewEdit}
    >
      {index < 0 ? (
        <Home content={content} now={now} edit={previewEdit} drafts />
      ) : (
        <NotePage
          note={content.notes[index]}
          path={`notes.${index}`}
          edit={previewEdit}
        />
      )}
    </Page>
  )
}

app.post('/studio/api/render', async (c) => {
  const { content, note } = await body(c)
  return c.html(previewBody(normalize(content), String(note ?? '')))
})

app.get('/studio/preview', async (c) => {
  if (!(await signedIn(c))) return c.redirect('/studio')
  const { content, draft } = await studio(c).state()
  const current = draft ?? content
  c.header('Content-Security-Policy', csp({ 'frame-ancestors': "'self'" }))
  return c.html(
    <Document
      content={current}
      origin={new URL(c.req.url).origin}
      path="/"
      noindex
      preview
      palette={paletteData(current)}
    >
      {previewBody(current, '')}
    </Document>,
  )
})

app.onError((err, c) => {
  console.error(err)
  if (c.req.path.startsWith('/studio/api'))
    return c.json({ error: 'server' }, 500)
  return c.text('Something went wrong. Please try again.', 500)
})

export default app
