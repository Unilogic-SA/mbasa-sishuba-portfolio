import { raw } from 'hono/html'
import type { Child } from 'hono/jsx'
import { safeUrl, type Content } from '../content'
import {
  EXTRAS_URL,
  HOME_CSS,
  NOTE_CSS,
  PREVIEW_URL,
  SITE_JS,
  SPECULATION,
  THEME_JS,
} from '../generated'
import { Command, Monitor, Moon, Sun } from './icons'

/** Marks an element as editable, so the Studio preview can link back to it. */
export type Edit = (path: string) => Record<string, string>
export const noEdit: Edit = () => ({})
export const previewEdit: Edit = (path) => ({ 'data-e': path })

const iconButton =
  'relative inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors duration-100 dark:text-zinc-400'

function Header({
  content,
  home,
  edit,
}: {
  content: Content
  home: boolean
  edit: Edit
}) {
  const { name, role, avatar } = content.site
  const Name = home ? 'h1' : 'p'
  let n = 0
  return (
    <header class="mb-8 flex items-center justify-between gap-6">
      <div>
        <Name
          class="font-medium text-black dark:text-white"
          {...edit('site.name')}
        >
          <a href="/">{name}</a>
        </Name>
        <p class="text-zinc-600 dark:text-zinc-400" {...edit('site.role')}>
          <span class="sr-only">{role}</span>
          <span class="chars" aria-hidden="true">
            {role.split(/(\s+)/).map((word) => (
              <span class="inline-block whitespace-pre">
                {[...word].map((char) => (
                  <i style={`--i:${n++}`}>{char}</i>
                ))}
              </span>
            ))}
          </span>
        </p>
      </div>
      {safeUrl(avatar) && (
        <img
          src={safeUrl(avatar)}
          alt={name}
          width="112"
          height="112"
          fetchpriority="high"
          class="size-24 shrink-0 rounded-3xl bg-zinc-100 object-cover shadow-sm ring-1 ring-zinc-200/80 sm:size-28 dark:bg-zinc-900 dark:ring-zinc-800"
          {...edit('site.avatar')}
        />
      )}
    </header>
  )
}

function Footer({ content, year }: { content: Content; year: number }) {
  return (
    <footer class="mt-24 border-t border-zinc-100 py-4 dark:border-zinc-800">
      <div class="flex items-center justify-between">
        <p class="text-xs text-zinc-500">
          © {year} {content.site.name}.
        </p>
        <div class="flex items-center gap-2">
          <button
            type="button"
            data-palette
            class={`${iconButton} hover:text-zinc-950 dark:hover:text-zinc-50`}
            aria-label="Open command menu"
            title="⌘K"
          >
            <Command />
          </button>
          <div class="relative flex" role="group" aria-label="Theme">
            <span class="theme-pill absolute size-7 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
            {(
              [
                ['light', 'Light', Sun],
                ['dark', 'Dark', Moon],
                ['system', 'System', Monitor],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                type="button"
                data-set-theme={id}
                class={iconButton}
                aria-label={`Switch to ${label} theme`}
              >
                <Icon />
              </button>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}

/** Everything inside <body>. The Studio preview swaps just this part. */
export function Page({
  content,
  home = false,
  year,
  edit = noEdit,
  children,
}: {
  content: Content
  home?: boolean
  year: number
  edit?: Edit
  children: Child
}) {
  return (
    <div class="relative mx-auto flex min-h-dvh w-full max-w-screen-sm flex-col px-4 pt-20">
      <Header content={content} home={home} edit={edit} />
      <div class="flex-1">{children}</div>
      <Footer content={content} year={year} />
    </div>
  )
}

export function Document({
  content,
  title,
  description,
  origin,
  path,
  note = false,
  noindex = false,
  preview = false,
  jsonLd,
  palette,
  children,
}: {
  content: Content
  title?: string
  description?: string
  origin: string
  path: string
  note?: boolean
  noindex?: boolean
  preview?: boolean
  jsonLd?: unknown
  palette?: unknown
  children: Child
}) {
  const { site } = content
  const fullTitle = title ? `${title} | ${site.name}` : site.name
  const about = description || site.description
  const share = safeUrl(site.shareImage)
  const shareUrl = share && new URL(share, origin).href
  return (
    <>
      {raw('<!doctype html>')}
      <html lang="en" class={preview ? 'still' : undefined}>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>{fullTitle}</title>
          <meta name="description" content={about} />
          <meta name="color-scheme" content="light dark" />
          <meta name="theme-color" content="#ffffff" />
          <script>{raw(THEME_JS)}</script>
          <style>{raw(note || preview ? NOTE_CSS : HOME_CSS)}</style>
          <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
          <link rel="icon" href="/favicon.ico" sizes="32x32" />
          {noindex ? (
            <meta name="robots" content="noindex" />
          ) : (
            <>
              <link rel="canonical" href={origin + path} />
              <meta property="og:type" content={note ? 'article' : 'website'} />
              <meta property="og:site_name" content={site.name} />
              <meta property="og:title" content={title || site.name} />
              <meta property="og:description" content={about} />
              <meta property="og:url" content={origin + path} />
              {shareUrl && <meta property="og:image" content={shareUrl} />}
              <meta
                name="twitter:card"
                content={shareUrl ? 'summary_large_image' : 'summary'}
              />
            </>
          )}
          {jsonLd ? (
            <script type="application/ld+json">{raw(json(jsonLd))}</script>
          ) : null}
        </head>
        <body class="bg-white tracking-tight text-zinc-950 antialiased dark:bg-zinc-950 dark:text-zinc-50">
          <div id="page">{children}</div>
          <script id="palette" type="application/json" data-src={EXTRAS_URL}>
            {raw(json(palette ?? {}))}
          </script>
          <script type="module">{raw(SITE_JS)}</script>
          {preview ? (
            <script type="module" src={PREVIEW_URL} />
          ) : (
            <script type="speculationrules">{raw(SPECULATION)}</script>
          )}
        </body>
      </html>
    </>
  )
}

const json = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')
