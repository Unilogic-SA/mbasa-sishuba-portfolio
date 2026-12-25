import type { Content } from './content'
import { duration, timeline } from './dates'
import { plain } from './markdown'

const WIDTH = 72

const wrap = (text: string, indent = '') =>
  text
    .split('\n')
    .map((line) => {
      const out: string[] = []
      let row = ''
      for (const word of line.split(/\s+/)) {
        if (row && indent.length + row.length + word.length + 1 > WIDTH) {
          out.push(indent + row)
          row = word
        } else row = row ? `${row} ${word}` : word
      }
      return [...out, indent + row].join('\n').trimEnd()
    })
    .join('\n')

/** The site as plain text, for anyone who arrives with curl. */
export function toText(content: Content, origin: string, now: Date) {
  const { site } = content
  const out = [site.name, site.role, '', wrap(plain(content.intro))]
  for (const s of content.sections) {
    if (s.hidden) continue
    const notes = content.notes.filter((n) => !n.draft)
    if (s.type === 'notes' && notes.length === 0) continue
    out.push('', '', s.title.toUpperCase(), '')
    if (s.type === 'text') out.push(wrap(plain(s.body)))
    if (s.type === 'projects')
      for (const p of s.items)
        out.push(p.title, wrap(p.description, '  '), p.link && `  ${p.link}`)
    if (s.type === 'notes')
      for (const n of notes)
        out.push(
          n.title,
          wrap(n.description, '  '),
          `  ${origin}/blog/${n.slug}`,
        )
    if (s.type === 'connect') {
      out.push(wrap(plain(s.body)), '')
      const pad = Math.max(0, ...s.items.map((l) => l.label.length)) + 2
      for (const l of s.items)
        out.push(l.label.padEnd(pad) + l.link.replace(/^mailto:/, ''))
    }
    if (s.type === 'work') {
      for (const j of s.items)
        out.push(
          `${[j.start, j.end].filter(Boolean).join(' - ').padEnd(21)}${j.title}`,
          `${' '.repeat(21)}${j.company}`,
        )
      const chart = timeline(s.items, now)
      if (s.timeline && chart) {
        out.push('')
        const col = (month: number) => Math.round((chart.pct(month) / 100) * 50)
        s.items.forEach((_, i) => {
          const span = chart.spans[i]
          if (!span) return
          const from = Math.min(col(span.from), 49)
          const to = Math.max(from + 1, col(span.to + 1))
          out.push(
            `${'·'.repeat(from)}${'█'.repeat(to - from)}${'·'.repeat(50 - to)}  ${duration(span.from, span.to)}`,
          )
        })
        let axis = ''
        for (const y of chart.years)
          axis = axis.padEnd(col(y.year * 12)) + y.year
        out.push(axis)
      }
    }
  }
  return out.join('\n') + '\n'
}
