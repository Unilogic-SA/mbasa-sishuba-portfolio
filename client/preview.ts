// Only runs inside the Studio's preview frame.
const page = document.getElementById('page')!

addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.source !== parent) return
  if (typeof e.data?.html === 'string') {
    const timeline = document.querySelector('[data-timeline]')
    page.innerHTML = e.data.html
    if (timeline)
      document.querySelector<HTMLElement>('[data-set-view="timeline"]')?.click()
  }
  if (typeof e.data?.reveal === 'string') {
    // Falls back to the closest parent, e.g. an item for one of its fields.
    let path: string = e.data.reveal
    let target: Element | undefined
    // A role is in the page twice, as a card and on the timeline.
    const visible = (at: string) =>
      [...document.querySelectorAll(`[data-e="${CSS.escape(at)}"]`)].find((n) =>
        n.checkVisibility(),
      )
    while (path && !(target = visible(path)))
      path = path.includes('.') ? path.slice(0, path.lastIndexOf('.')) : ''
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
})

// Clicking something in the preview opens its field in the editor.
document.addEventListener(
  'click',
  (e) => {
    const target = e.target as Element
    if (target.closest('footer, [data-set-view], [data-copy-url], dialog'))
      return
    e.preventDefault()
    const path = target.closest<HTMLElement>('[data-e]')?.dataset.e
    if (path) parent.postMessage({ edit: path }, location.origin)
  },
  true,
)
parent.postMessage({ ready: true }, location.origin)
