import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_CONTENT, normalize, safeUrl } from '../src/content.ts'
import { duration, parseMonth, timeline } from '../src/dates.ts'

test('starting content survives normalizing unchanged', () => {
  assert.deepEqual(normalize(DEFAULT_CONTENT), DEFAULT_CONTENT)
})

test('normalize copes with junk', () => {
  const c = normalize({ sections: [{ type: 'nope' }, null, 4], notes: 'x' })
  assert.deepEqual([c.sections, c.notes, c.site.name], [[], [], ''])
})

test('notes always get a unique page address', () => {
  const { notes } = normalize({
    notes: [{ title: 'Café notes' }, { title: 'Cafe Notes' }, {}],
  })
  assert.deepEqual(
    notes.map((n) => n.slug),
    ['cafe-notes', 'cafe-notes-2', 'note'],
  )
})

test('safeUrl blocks scripts and completes bare links', () => {
  assert.equal(safeUrl('javascript:alert(1)'), '')
  assert.equal(safeUrl(' data:text/html,x'), '')
  assert.equal(safeUrl('//evil.example'), '')
  assert.equal(safeUrl('/\\evil.example'), '')
  assert.equal(safeUrl('linkedin.com/in/me'), 'https://linkedin.com/in/me')
  assert.equal(safeUrl('me@example.com'), 'mailto:me@example.com')
  assert.equal(safeUrl('/blog/x'), '/blog/x')
})

test('dates', () => {
  const now = new Date('2026-06-15')
  assert.equal(parseMonth('March 2026'), 2026 * 12 + 2)
  assert.equal(parseMonth('Present', now), 2026 * 12 + 5)
  assert.equal(parseMonth('last year'), null)
  assert.equal(
    duration(parseMonth('Aug 2024'), parseMonth('Jan 2026')),
    '1 yr 6 mos',
  )
  assert.equal(duration(5, 5), '1 mo')
})

test('timeline skips what it cannot date', () => {
  assert.equal(timeline([{ start: 'soon', end: '' }]), null)
  const chart = timeline([
    { start: 'Jan 2024', end: 'Dec 2024' },
    { start: 'Mar 2026', end: 'Jan 2025' },
  ])
  assert.deepEqual([chart.spans[1], chart.pct(chart.from)], [null, 0])
})
