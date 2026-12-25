// The shape of everything editable on the site, plus the starting content.
// The live copy is edited in /studio. DEFAULT_CONTENT is only used until the
// first publish.

export type WorkItem = {
  id: string
  title: string
  company: string
  start: string
  end: string
  link: string
  summary: string
}

export type ProjectItem = {
  id: string
  title: string
  description: string
  link: string
  image: string
}

export type LinkItem = { id: string; label: string; link: string }

type Base = { id: string; title: string; hidden: boolean }

export type WorkSection = Base & {
  type: 'work'
  timeline: boolean
  items: WorkItem[]
}
export type ProjectsSection = Base & { type: 'projects'; items: ProjectItem[] }
export type NotesSection = Base & { type: 'notes' }
export type TextSection = Base & { type: 'text'; body: string }
export type ConnectSection = Base & {
  type: 'connect'
  body: string
  items: LinkItem[]
}

export type Section =
  WorkSection | ProjectsSection | NotesSection | TextSection | ConnectSection

export type Note = {
  id: string
  slug: string
  title: string
  description: string
  body: string
  date: string
  draft: boolean
}

export type Content = {
  site: {
    name: string
    role: string
    email: string
    description: string
    url: string
    avatar: string
    shareImage: string
    extras: boolean
  }
  intro: string
  sections: Section[]
  notes: Note[]
}

export const DEFAULT_CONTENT: Content = {
  site: {
    name: 'Mbasa Sishuba',
    role: 'Digital Project Manager',
    email: 'mbasasishuba2@gmail.com',
    description:
      'Digital Project Manager focused on content production, campaign delivery and cross-functional project coordination.',
    url: '',
    avatar: '/mbasa.webp',
    shareImage: '/share.png',
    extras: true,
  },
  intro:
    'I help teams deliver content, campaign and digital projects through clear briefs, steady coordination and practical project management.\n\nMy work sits between clients, internal teams and external partners, helping keep requirements clear, priorities visible and delivery moving.',
  sections: [
    {
      id: 'work',
      type: 'work',
      title: 'Work Experience',
      hidden: false,
      timeline: true,
      items: [
        {
          id: 'work1',
          title: 'Project Manager',
          company: 'Plan.Net CreativeNest South Africa',
          start: 'Mar 2026',
          end: 'Present',
          link: 'https://www.house-of-communication.com/de/en.html',
          summary: '',
        },
        {
          id: 'work2',
          title: 'Intermediate Project Manager',
          company: 'MakeReign',
          start: 'Feb 2026',
          end: 'Mar 2026',
          link: 'https://www.makereign.com/',
          summary: '',
        },
        {
          id: 'work3',
          title: 'Junior Project Manager',
          company: 'MakeReign',
          start: 'Aug 2024',
          end: 'Jan 2026',
          link: 'https://www.makereign.com/',
          summary: '',
        },
        {
          id: 'work4',
          title: 'Graduate Programme | Project Manager',
          company: 'MakeReign',
          start: 'Jan 2024',
          end: 'Jul 2024',
          link: 'https://www.makereign.com/',
          summary: '',
        },
        {
          id: 'work5',
          title: 'Customer Success Intern',
          company: 'Franc',
          start: 'Aug 2023',
          end: 'Jan 2024',
          link: '',
          summary: '',
        },
      ],
    },
    { id: 'notes', type: 'notes', title: 'Notes', hidden: false },
    {
      id: 'connect',
      type: 'connect',
      title: 'Connect',
      hidden: false,
      body: 'For work opportunities or relevant project management roles, email me or connect with me on LinkedIn. [mbasasishuba2@gmail.com](mailto:mbasasishuba2@gmail.com)',
      items: [
        {
          id: 'email',
          label: 'Email',
          link: 'mailto:mbasasishuba2@gmail.com',
        },
        {
          id: 'linkedin',
          label: 'LinkedIn',
          link: 'https://www.linkedin.com/in/mbasasishuba/',
        },
      ],
    },
  ],
  notes: [
    {
      id: 'note-1',
      slug: 'first-note-coming-soon',
      title: 'First note coming soon',
      description:
        'Short notes on project management, delivery, operations and the way I think about work.',
      body: 'This section is intentionally light for now. I will use it later for short notes on project management, digital delivery, operations and practical ways of working.',
      date: '',
      draft: false,
    },
  ],
}

export const slugify = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)

/** Only lets through links that are safe to put in an href or src. */
export const safeUrl = (value: string) => {
  const url = value.trim()
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url
  if (/^(\/(?![/\\])|#)/.test(url)) return url
  // "me@example.com" and "linkedin.com/in/me", typed without the protocol
  if (/^[^\s@/:]+@[^\s@/:]+\.[a-z]+$/i.test(url)) return `mailto:${url}`
  if (/^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(url)) return `https://${url}`
  return ''
}

type Raw = Record<string, unknown>
const obj = (v: unknown): Raw => (v && typeof v === 'object' ? (v as Raw) : {})
const str = (v: unknown, max = 500) =>
  typeof v === 'string' ? v.slice(0, max) : ''
const list = (v: unknown, max = 100): Raw[] =>
  Array.isArray(v) ? v.slice(0, max).map(obj) : []

/** Rebuilds content from untrusted JSON so rendering can rely on its shape. */
export function normalize(input: unknown): Content {
  const raw = obj(input)
  const site = obj(raw.site)

  const ids = new Set<string>()
  const uid = (v: unknown) => {
    let id = slugify(str(v, 60)) || crypto.randomUUID().slice(0, 8)
    while (ids.has(id)) id = crypto.randomUUID().slice(0, 8)
    ids.add(id)
    return id
  }

  const sections = list(raw.sections, 30).flatMap((s): Section[] => {
    const base = {
      id: uid(s.id),
      title: str(s.title, 120),
      hidden: s.hidden === true,
    }
    switch (s.type) {
      case 'work':
        return [
          {
            ...base,
            type: 'work',
            timeline: s.timeline !== false,
            items: list(s.items).map((i) => ({
              id: uid(i.id),
              title: str(i.title),
              company: str(i.company),
              start: str(i.start, 40),
              end: str(i.end, 40),
              link: str(i.link, 2000),
              summary: str(i.summary, 4000),
            })),
          },
        ]
      case 'projects':
        return [
          {
            ...base,
            type: 'projects',
            items: list(s.items).map((i) => ({
              id: uid(i.id),
              title: str(i.title),
              description: str(i.description, 2000),
              link: str(i.link, 2000),
              image: str(i.image, 2000),
            })),
          },
        ]
      case 'notes':
        return [{ ...base, type: 'notes' }]
      case 'text':
        return [{ ...base, type: 'text', body: str(s.body, 20000) }]
      case 'connect':
        return [
          {
            ...base,
            type: 'connect',
            body: str(s.body, 20000),
            items: list(s.items).map((i) => ({
              id: uid(i.id),
              label: str(i.label, 80),
              link: str(i.link, 2000),
            })),
          },
        ]
      default:
        return []
    }
  })

  const slugs = new Set<string>()
  const notes = list(raw.notes, 300).map((n): Note => {
    const base = slugify(str(n.slug)) || slugify(str(n.title)) || 'note'
    let slug = base
    for (let i = 2; slugs.has(slug); i++) slug = `${base}-${i}`
    slugs.add(slug)
    return {
      id: uid(n.id),
      slug,
      title: str(n.title),
      description: str(n.description, 1000),
      body: str(n.body, 100000),
      date: /^\d{4}-\d{2}-\d{2}$/.test(str(n.date)) ? str(n.date) : '',
      draft: n.draft === true,
    }
  })

  return {
    site: {
      name: str(site.name, 120),
      role: str(site.role, 160),
      email: str(site.email, 200).trim(),
      description: str(site.description, 500),
      url: /^https?:\/\/[^/\s]+/.exec(str(site.url).trim())?.[0] ?? '',
      avatar: str(site.avatar, 2000),
      shareImage: str(site.shareImage, 2000),
      extras: site.extras !== false,
    },
    intro: str(raw.intro, 20000),
    sections,
    notes,
  }
}
