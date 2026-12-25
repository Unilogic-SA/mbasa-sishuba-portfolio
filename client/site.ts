// The motion and controls for the public site. No framework: everything is
// delegated from the document, so the Studio preview can swap the page's HTML
// without anything being re-attached.

declare global {
  interface Window {
    applyTheme(): void
  }
}

const doc = document
const find = <T extends HTMLElement>(e: Event, selector: string) =>
  e.target instanceof Element ? e.target.closest<T>(selector) : null

export function setTheme(theme: string) {
  try {
    localStorage.theme = theme
  } catch {}
  window.applyTheme()
}

export function setView(view: string, from?: Element) {
  const section =
    from?.closest('[data-section]') ??
    doc.querySelector('[data-set-view]')?.closest('[data-section]')
  if (!section) return
  section.toggleAttribute('data-timeline', view === 'timeline')
  section
    .querySelectorAll<HTMLElement>('[data-show]')
    .forEach((el) => el.classList.toggle('hidden', el.dataset.show !== view))
  section
    .querySelectorAll<HTMLElement>('[data-set-view]')
    .forEach((el) =>
      el.setAttribute('aria-pressed', String(el.dataset.setView === view)),
    )
}

// The command menu loads the first time it's needed.
type Extras = typeof import('./extras')
let extras: Promise<Extras> | undefined
const loadExtras = () =>
  (extras ??= import(
    doc.getElementById('palette')!.dataset.src!
  ) as Promise<Extras>)

doc.addEventListener('click', (e) => {
  const theme = find(e, '[data-set-theme]')
  if (theme) setTheme(theme.dataset.setTheme!)

  const view = find(e, '[data-set-view]')
  if (view) setView(view.dataset.setView!, view)

  if (find(e, '[data-palette]'))
    loadExtras().then((x) => x.open(setTheme, setView))

  const copy = find(e, '[data-copy-url]')
  if (copy)
    navigator.clipboard.writeText(location.href).then(() => {
      const flip = (done: boolean) => {
        copy.querySelector<HTMLElement>('[data-idle]')!.hidden = done
        copy.querySelector<HTMLElement>('[data-done]')!.hidden = !done
      }
      flip(true)
      setTimeout(flip, 2000, false)
    })
})

doc
  .querySelector('[data-palette]')
  ?.addEventListener('pointerenter', loadExtras, {
    once: true,
  })

let typed = ''
addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    loadExtras().then((x) => x.open(setTheme, setView))
  } else if (e.key.length === 1 && !find(e, 'input, textarea')) {
    typed = (typed + e.key.toLowerCase()).slice(-5)
    if (typed === 'scope') loadExtras().then((x) => x.typedScope())
  }
})

// Spotlight on cards, magnetic links, and the pill that follows the notes.
if (
  matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)')
    .matches
) {
  const spot = doc.createElement('div')
  spot.className = 'spot'
  let card: HTMLElement | null = null
  let magnet: HTMLElement | null = null
  let x = 0
  let y = 0
  let tx = 0
  let ty = 0
  let frame = 0

  const step = () => {
    x += (tx - x) * 0.2
    y += (ty - y) * 0.2
    spot.style.transform = `translate(${x}px,${y}px)`
    frame =
      Math.abs(tx - x) + Math.abs(ty - y) > 0.2
        ? requestAnimationFrame(step)
        : 0
  }

  doc.addEventListener(
    'pointermove',
    (e) => {
      const over = find(e, '[data-spot]')
      if (over) {
        const box = over.getBoundingClientRect()
        tx = e.clientX - box.left
        ty = e.clientY - box.top
        if (over !== card) {
          x = tx
          y = ty
          over.prepend(spot)
          spot.classList.remove('on')
          void spot.offsetWidth
          spot.classList.add('on')
        }
        frame ||= requestAnimationFrame(step)
      } else if (card) spot.classList.remove('on')
      card = over

      const near = find(e, '[data-magnetic]')
      if (magnet && magnet !== near) magnet.style.translate = ''
      if (near) {
        const box = near.getBoundingClientRect()
        const [ox = 0, oy = 0] = near.style.translate.split(' ').map(parseFloat)
        const dx = e.clientX - (box.left - ox + box.width / 2)
        const dy = e.clientY - (box.top - oy + box.height / 2)
        const pull = 0.3 * Math.max(0, 1 - Math.hypot(dx, dy) / 100)
        near.style.translate = `${(dx * pull).toFixed(1)}px ${(dy * pull).toFixed(1)}px`
      }
      magnet = near
    },
    { passive: true },
  )
}

doc.addEventListener('pointerover', (e) => {
  const listEl = find(e, '[data-hover-list]')
  const link = find(e, '[data-hover-list] > a')
  const pill = listEl?.querySelector<HTMLElement>('.hover-pill')
  if (link && pill) {
    // First hover appears in place. After that it slides between notes.
    if (!pill.classList.contains('on')) pill.style.transition = 'opacity .2s'
    pill.style.cssText += `;top:${link.offsetTop}px;left:${link.offsetLeft}px;width:${link.offsetWidth}px;height:${link.offsetHeight}px`
    void pill.offsetWidth
    pill.style.transition = ''
    pill.classList.add('on')
  } else if (!listEl) {
    doc
      .querySelectorAll('.hover-pill.on')
      .forEach((el) => el.classList.remove('on'))
  }
})

console.log(
  '%cPoking around? Same.%c\nTry ⌘K, or open this page with curl.',
  'font-weight:600',
  '',
)
