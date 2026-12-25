import { Marked, type Tokens } from 'marked'
import { highlight } from 'sugar-high'
import { safeUrl } from './content'

export const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  )

const marked = new Marked({
  gfm: true,
  renderer: {
    // Raw HTML is shown as text, never run.
    html: ({ text }: Tokens.HTML | Tokens.Tag) => escapeHtml(text),
    link({ href, title, tokens }: Tokens.Link) {
      const text = this.parser.parseInline(tokens)
      const url = safeUrl(href)
      if (!url) return text
      const external = /^https?:/i.test(url)
        ? ' target="_blank" rel="noopener noreferrer"'
        : ''
      const tip = title ? ` title="${escapeHtml(title)}"` : ''
      return `<a href="${escapeHtml(url)}"${tip}${external}>${text}</a>`
    },
    image({ href, title, text }: Tokens.Image) {
      const url = safeUrl(href)
      if (!url) return escapeHtml(text)
      const img = `<img src="${escapeHtml(url)}" alt="${escapeHtml(text)}" loading="lazy" decoding="async">`
      return title
        ? `<span class="figure">${img}<span class="caption">${escapeHtml(title)}</span></span>`
        : img
    },
    code: ({ text }: Tokens.Code) =>
      `<pre><code>${highlight(text)}</code></pre>`,
  },
})

export const markdown = (source: string) =>
  marked.parse(source, { async: false })

/** Markdown with the formatting taken off, for the plain text version. */
export const plain = (source: string) =>
  source
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/(\*\*|__|`)/g, '')
    .trim()
