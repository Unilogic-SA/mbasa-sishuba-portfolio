// The command menu and the project management in-jokes. Loaded on demand.

type Command = { label: string; hint?: string; group: string; run: () => void }
type Data = {
  email?: string
  extras?: boolean
  sections?: { id: string; title: string }[]
  notes?: { slug: string; title: string }[]
  links?: { label: string; link: string }[]
}
type Setter = (value: string) => void

const data: Data = JSON.parse(document.getElementById('palette')!.textContent!)

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
) => {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

// Toast

let toastTimer = 0
function toast(message: string, dot = '') {
  document.querySelector('.toast')?.remove()
  const node = el('div', 'toast')
  node.setAttribute('role', 'status')
  if (dot) {
    const mark = el('span', 'dot')
    mark.style.background = dot
    node.append(mark)
  }
  node.append(message)
  document.body.append(node)
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => node.remove(), 3500)
}

// Scope creep: each request adds a card to Work Experience.

const REQUESTS = [
  ['Quick one', "Small change, shouldn't take long", 'By EOD'],
  ['Quick one v2', 'Can the logo be bigger?', 'By EOD'],
  ['Final', 'Same thing, but also in 9:16', 'By lunch'],
  ['Final_FINAL', 'Actually, v1 was better', 'Yesterday'],
]
let creep = 0
function scopeCreep() {
  const list = document.querySelector<HTMLElement>('[data-show="list"]')
  const card = list?.querySelector<HTMLElement>('[data-spot]')
  if (!list || !card)
    return toast('Change request logged. Nobody read the brief.')
  document.querySelector<HTMLElement>('[data-set-view="list"]')?.click()
  if (creep === REQUESTS.length) {
    document.querySelectorAll('.creep').forEach((n) => n.remove())
    creep = 0
    return toast('Scope frozen. Raise a change request.', '#22c55e')
  }
  const [title, from, due] = REQUESTS[creep++]
  const copy = card.cloneNode(true) as HTMLElement
  copy.classList.add('creep')
  copy.querySelector('.spot')?.remove()
  copy.querySelector('h3')!.textContent = title
  const [company, date] = copy.querySelectorAll('p')
  company.textContent = from
  date.textContent = due
  copy.querySelectorAll('.copy').forEach((n) => n.parentElement!.remove())
  list.prepend(copy)
  copy.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

export function typedScope() {
  if (data.extras) scopeCreep()
}

// Status check

const STATUS = [
  ['#22c55e', 'On track'],
  ['#f59e0b', 'Waiting on feedback'],
  ['#ef4444', 'Feedback received: "Can it pop more?"'],
  ['#22c55e', 'Back on track. We had a call.'],
]
let status = 0
const checkStatus = () => {
  const [color, text] = STATUS[status++ % STATUS.length]
  toast(text, color)
}

// 9:16 safe zones over the page, as you'd check a Reel or TikTok

function safeZones() {
  const existing = document.querySelector('.safe')
  if (existing) return existing.remove()
  const node = el('div', 'safe')
  node.append(
    el('span', 'safe-top', 'Keep clear: account name'),
    el('span', 'safe-side', 'Buttons'),
    el('span', 'safe-bottom', 'Keep clear: caption and audio'),
  )
  document.body.append(node)
  toast('9:16 safe zones on. Press Esc to hide them.')
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.querySelector('.safe')?.remove()
})

// Command menu

function commands(setTheme: Setter, setView: Setter): Command[] {
  const go = (href: string) => () => location.assign(href)
  const home =
    location.pathname === '/' || location.pathname === '/studio/preview'
  const out: Command[] = []
  for (const s of data.sections ?? [])
    out.push({
      group: 'Go to',
      label: s.title,
      run: () =>
        home
          ? document
              .getElementById(s.id)
              ?.scrollIntoView({ behavior: 'smooth' })
          : go(`/#${s.id}`)(),
    })
  for (const n of data.notes ?? [])
    out.push({
      group: 'Go to',
      label: n.title,
      hint: 'Note',
      run: go(`/blog/${n.slug}`),
    })
  if (data.email)
    out.push({
      group: 'Contact',
      label: 'Copy email address',
      hint: data.email,
      run: () =>
        navigator.clipboard
          .writeText(data.email!)
          .then(() => toast('Email address copied')),
    })
  for (const l of data.links ?? [])
    out.push({
      group: 'Contact',
      label: l.label,
      run: () =>
        l.link.startsWith('http')
          ? window.open(l.link, '_blank', 'noopener')
          : go(l.link)(),
    })
  if (document.querySelector('[data-set-view]')) {
    const on = document.querySelector('[data-timeline]')
    out.push({
      group: 'View',
      label: on ? 'Show experience as a list' : 'Show experience as a timeline',
      run: () => {
        setView(on ? 'list' : 'timeline')
        document
          .querySelector('[data-set-view]')
          ?.closest('section')
          ?.scrollIntoView({ behavior: 'smooth' })
      },
    })
  }
  for (const t of ['Light', 'Dark', 'System'])
    out.push({
      group: 'View',
      label: `${t} theme`,
      run: () => setTheme(t.toLowerCase()),
    })
  out.push({
    group: 'View',
    label: 'Plain text version',
    run: go('/plain.txt'),
  })
  if (data.extras)
    out.push(
      {
        group: 'Project tools',
        label: 'Check project status',
        run: checkStatus,
      },
      {
        group: 'Project tools',
        label: 'Request a small change',
        run: scopeCreep,
      },
      { group: 'Project tools', label: 'Show 9:16 safe zones', run: safeZones },
    )
  out.push({
    group: 'Site',
    label: 'Edit this site',
    hint: 'Owner only',
    run: go('/studio'),
  })
  return out
}

let dialog: HTMLDialogElement | undefined

export function open(setTheme: Setter, setView: Setter) {
  if (dialog?.open) return dialog.close()
  dialog = el('dialog', 'menu')
  dialog.setAttribute('aria-label', 'Command menu')
  const input = el('input')
  input.type = 'text'
  input.placeholder = 'Type a command'
  input.setAttribute('role', 'combobox')
  input.setAttribute('aria-expanded', 'true')
  input.setAttribute('aria-controls', 'menu-list')
  input.setAttribute('aria-label', 'Type a command')
  input.autocomplete = 'off'
  const list = el('div', 'menu-list')
  list.id = 'menu-list'
  list.setAttribute('role', 'listbox')
  dialog.append(input, list)
  document.body.append(dialog)

  const all = commands(setTheme, setView)
  let shown: Command[] = []
  let active = 0

  const run = (command?: Command) => {
    if (!command) return
    dialog!.close()
    command.run()
  }
  const mark = () => {
    list.querySelectorAll('[role=option]').forEach((node, i) => {
      node.setAttribute('aria-selected', String(i === active))
      if (i === active) {
        node.scrollIntoView({ block: 'nearest' })
        input.setAttribute('aria-activedescendant', node.id)
      }
    })
  }
  const draw = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean)
    shown = all.filter((c) => {
      const text = `${c.group} ${c.label} ${c.hint ?? ''}`.toLowerCase()
      return words.every((w) => text.includes(w))
    })
    active = 0
    list.replaceChildren()
    let group = ''
    shown.forEach((c, i) => {
      if (c.group !== group)
        list.append(el('p', 'menu-group', (group = c.group)))
      const item = el('div', 'menu-item', c.label)
      item.id = `menu-${i}`
      item.setAttribute('role', 'option')
      if (c.hint) item.append(el('span', '', c.hint))
      item.addEventListener('pointermove', () => {
        if (active !== i) {
          active = i
          mark()
        }
      })
      item.addEventListener('click', () => run(c))
      list.append(item)
    })
    if (!shown.length)
      list.append(
        el('p', 'menu-group', "Nothing by that name. It's not in the brief."),
      )
    mark()
  }

  input.addEventListener('input', draw)
  dialog.addEventListener('keydown', (e) => {
    const move = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (move && shown.length) {
      e.preventDefault()
      active = (active + move + shown.length) % shown.length
      mark()
    } else if (e.key === 'Enter') {
      e.preventDefault()
      run(shown[active])
    }
    e.stopPropagation()
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      dialog!.close()
    }
  })
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog!.close()
  })
  const current = dialog
  dialog.addEventListener('close', () => current.remove())
  dialog.showModal()
  draw()
  input.focus()
}
