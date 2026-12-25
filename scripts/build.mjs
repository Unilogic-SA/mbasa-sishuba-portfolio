// Compiles CSS and client scripts. The public site's CSS and JS are inlined
// into the HTML (src/generated.ts). Everything loaded on demand gets a hashed
// file in dist/assets that can be cached forever.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { build } from 'esbuild'

const run = promisify(execFile)
const root = new URL('..', import.meta.url).pathname
process.chdir(root)

const hash = (text, encoding = 'hex') =>
  createHash('sha256').update(text).digest(encoding)

async function css(name) {
  const out = `node_modules/.cache/site/${name}.css`
  await run('node_modules/.bin/tailwindcss', [
    ...['-i', `src/styles/${name}.css`, '-o', out, '--minify'],
  ])
  return (await readFile(out, 'utf8')).replace(/\/\*!.*?\*\//gs, '').trim()
}

async function js(entry, options = {}) {
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    minify: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    legalComments: 'none',
    ...options,
  })
  return result.outputFiles[0].text.trim()
}

await mkdir('node_modules/.cache/site', { recursive: true })
const [home, note, studioCss, theme, site, extras, preview, studio] =
  await Promise.all([
    css('home'),
    css('note'),
    css('studio'),
    js('client/theme.js', { format: 'iife' }),
    js('client/site.ts'),
    js('client/extras.ts'),
    js('client/preview.ts'),
    js('studio/main.tsx', { jsx: 'automatic', jsxImportSource: 'preact' }),
  ])

await rm('dist', { recursive: true, force: true })
await cp('public', 'dist', { recursive: true })
await mkdir('dist/assets', { recursive: true })
const asset = async (name, ext, text) => {
  const file = `/assets/${name}.${hash(text).slice(0, 10)}.${ext}`
  await writeFile(`dist${file}`, text)
  return file
}

const speculation = JSON.stringify({
  prerender: [
    {
      where: {
        and: [
          { or: [{ href_matches: '/' }, { href_matches: '/blog/*' }] },
          { not: { href_matches: '/studio*' } },
        ],
      },
      eagerness: 'moderate',
    },
  ],
})

const values = {
  HOME_CSS: home,
  NOTE_CSS: note,
  THEME_JS: theme,
  SITE_JS: site,
  SPECULATION: speculation,
  SCRIPT_HASHES: [theme, site, speculation]
    .map((s) => `'sha256-${hash(s, 'base64')}'`)
    .join(' '),
  EXTRAS_URL: await asset('extras', 'js', extras),
  PREVIEW_URL: await asset('preview', 'js', preview),
  STUDIO_JS_URL: await asset('studio', 'js', studio),
  STUDIO_CSS_URL: await asset('studio', 'css', studioCss),
}
// Changes whenever the code that renders pages does, so ETags never go stale.
const sources = ['index.tsx', 'content.ts', 'dates.ts', 'markdown.ts']
  .concat(['home', 'note', 'page', 'icons'].map((v) => `views/${v}.tsx`))
  .map((f) => readFile(`src/${f}`, 'utf8'))
values.BUILD_ID = hash(
  JSON.stringify(values) + (await Promise.all(sources)).join(''),
).slice(0, 10)

const generated =
  '// Written by scripts/build.mjs. Do not edit.\n' +
  Object.entries(values)
    .map(([k, v]) => `export const ${k} = ${JSON.stringify(v)}\n`)
    .join('')
// `wrangler dev` watches src, so an identical write would rebuild forever.
if ((await readFile('src/generated.ts', 'utf8').catch(() => '')) !== generated)
  await writeFile('src/generated.ts', generated)

const kb = (s) => `${(s.length / 1024).toFixed(1)} kB`
console.log(
  `inline: home css ${kb(home)}, note css ${kb(note)}, js ${kb(theme + site)}`,
)
console.log(`on demand: command menu ${kb(extras)}, studio ${kb(studio)}`)
