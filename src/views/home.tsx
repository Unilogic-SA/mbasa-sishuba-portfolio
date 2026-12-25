import { raw } from 'hono/html'
import type { Child } from 'hono/jsx'
import {
  safeUrl,
  type ConnectSection,
  type Content,
  type ProjectsSection,
  type Section,
  type WorkSection,
} from '../content'
import { duration, isOngoing, timeline } from '../dates'
import { markdown } from '../markdown'
import { Arrow, Gantt, List } from './icons'
import { noEdit, type Edit } from './page'

const Prose = ({
  source,
  ...rest
}: {
  source: string
  [k: string]: string
}) => (
  <div class="copy text-zinc-600 dark:text-zinc-400" {...rest}>
    {raw(markdown(source))}
  </div>
)

function Card({ children, edit }: { children: Child; edit: object }) {
  return (
    <div
      data-spot
      class="relative overflow-hidden rounded-2xl bg-zinc-300/30 p-px dark:bg-zinc-600/30"
      {...edit}
    >
      <div class="relative h-full rounded-[15px] bg-white p-4 dark:bg-zinc-950">
        {children}
      </div>
    </div>
  )
}

function External({
  link,
  class: className,
  children,
}: {
  link: string
  class?: string
  children: Child
}) {
  const href = safeUrl(link)
  if (!href) return <>{children}</>
  return (
    <a
      href={href}
      class={className}
      {...(/^https?:/i.test(href)
        ? { target: '_blank', rel: 'noopener noreferrer' }
        : {})}
    >
      {children}
    </a>
  )
}

function Work({
  section,
  path,
  now,
  edit,
}: {
  section: WorkSection
  path: string
  now: Date
  edit: Edit
}) {
  const chart = section.timeline ? timeline(section.items, now) : null
  return (
    <>
      <div class="mb-5 flex h-7 items-center justify-between">
        <h2 class="text-lg font-medium" {...edit(`${path}.title`)}>
          {section.title}
        </h2>
        {chart && (
          <div class="relative flex" role="group" aria-label="View">
            <span class="view-pill absolute size-7 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
            {(
              [
                ['list', 'List', List],
                ['timeline', 'Timeline', Gantt],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                type="button"
                data-set-view={id}
                aria-pressed={id === 'list' ? 'true' : 'false'}
                aria-label={`${label} view`}
                title={label}
                class="relative inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors duration-100 dark:text-zinc-400"
              >
                <Icon />
              </button>
            ))}
          </div>
        )}
      </div>

      <div data-show="list" class="flex flex-col space-y-2">
        {section.items.map((job, i) => (
          <Card edit={edit(`${path}.items.${i}`)}>
            <div class="flex flex-col justify-between gap-x-6 sm:flex-row">
              <div>
                <h3 class="dark:text-zinc-100">{job.title}</h3>
                <p class="text-zinc-500 dark:text-zinc-400">
                  <External
                    link={job.link}
                    class="transition-colors hover:text-zinc-900 dark:hover:text-zinc-100"
                  >
                    {job.company}
                  </External>
                </p>
              </div>
              <p class="mt-1 shrink-0 text-sm text-zinc-500 sm:mt-0 sm:text-base sm:text-zinc-600 dark:text-zinc-400">
                {[job.start, job.end].filter(Boolean).join(' - ')}
              </p>
            </div>
            {job.summary && (
              <div class="mt-3">
                <Prose source={job.summary} />
              </div>
            )}
          </Card>
        ))}
      </div>

      {chart && (
        <div data-show="timeline" class="hidden">
          <Card edit={{}}>
            <ol class="space-y-4">
              {section.items.map((job, i) => {
                const span = chart.spans[i]
                if (!span) return null
                const live = isOngoing(job.end)
                const left = chart.pct(span.from)
                const width = chart.pct(span.to + 1) - left
                return (
                  <li {...edit(`${path}.items.${i}`)}>
                    <div class="flex items-baseline justify-between gap-4">
                      <p class="min-w-0 truncate">
                        <span class="dark:text-zinc-100">{job.title}</span>{' '}
                        <span class="text-zinc-500 dark:text-zinc-400">
                          {job.company}
                        </span>
                      </p>
                      <p class="shrink-0 text-sm text-zinc-500 dark:text-zinc-400">
                        {duration(span.from, span.to)}
                      </p>
                    </div>
                    <div class="relative mt-2 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-900">
                      <span
                        class={`bar absolute inset-y-0 rounded-full ${live ? 'live bg-zinc-950 dark:bg-zinc-50' : 'bg-zinc-300 dark:bg-zinc-700'}`}
                        style={`left:${left.toFixed(2)}%;width:${width.toFixed(2)}%;--i:${section.items.length - i}`}
                      />
                    </div>
                  </li>
                )
              })}
            </ol>
            <div
              aria-hidden="true"
              class="relative mt-4 h-4 text-xs text-zinc-500 dark:text-zinc-400"
            >
              {chart.years.map((y) => (
                <span
                  class="absolute border-l border-zinc-200 pl-1.5 leading-4 dark:border-zinc-800"
                  style={`left:${y.at.toFixed(2)}%`}
                >
                  {y.year}
                </span>
              ))}
            </div>
          </Card>
        </div>
      )}
    </>
  )
}

function Projects({
  section,
  path,
  edit,
}: {
  section: ProjectsSection
  path: string
  edit: Edit
}) {
  return (
    <>
      <h2 class="mb-5 text-lg font-medium" {...edit(`${path}.title`)}>
        {section.title}
      </h2>
      <div class="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {section.items.map((item, i) => {
          const image = safeUrl(item.image)
          return (
            <div class="space-y-2" {...edit(`${path}.items.${i}`)}>
              {image && (
                <External link={item.link} class="block">
                  <img
                    src={image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    class="aspect-video w-full rounded-2xl bg-zinc-50 object-cover ring-1 ring-zinc-200/50 ring-inset dark:bg-zinc-900 dark:ring-zinc-800/50"
                  />
                </External>
              )}
              <div class="px-1">
                <h3 class="dark:text-zinc-100">
                  <External link={item.link} class="sweep">
                    {item.title}
                  </External>
                </h3>
                <p class="text-zinc-600 dark:text-zinc-400">
                  {item.description}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}

function Connect({
  section,
  path,
  edit,
}: {
  section: ConnectSection
  path: string
  edit: Edit
}) {
  return (
    <>
      <h2 class="mb-5 text-lg font-medium" {...edit(`${path}.title`)}>
        {section.title}
      </h2>
      {section.body && (
        <div class="mb-5">
          <Prose source={section.body} {...edit(`${path}.body`)} />
        </div>
      )}
      <div class="flex flex-wrap items-center gap-3">
        {section.items.map((item, i) => (
          <span data-magnetic {...edit(`${path}.items.${i}`)}>
            <External
              link={item.link}
              class="inline-flex shrink-0 items-center gap-px rounded-full bg-zinc-100 px-2.5 py-1 text-sm text-black transition-colors duration-200 hover:bg-zinc-950 hover:text-zinc-50 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              {item.label}
              <Arrow />
            </External>
          </span>
        ))}
      </div>
    </>
  )
}

export function Home({
  content,
  now,
  edit = noEdit,
  drafts = false,
}: {
  content: Content
  now: Date
  edit?: Edit
  drafts?: boolean
}) {
  const notes = content.notes
    .map((note, i) => ({ note, path: `notes.${i}` }))
    .filter(({ note }) => drafts || !note.draft)

  const render = (section: Section, path: string) => {
    switch (section.type) {
      case 'work':
        return <Work section={section} path={path} now={now} edit={edit} />
      case 'projects':
        return <Projects section={section} path={path} edit={edit} />
      case 'connect':
        return <Connect section={section} path={path} edit={edit} />
      case 'text':
        return (
          <>
            <h2 class="mb-5 text-lg font-medium" {...edit(`${path}.title`)}>
              {section.title}
            </h2>
            <Prose source={section.body} {...edit(`${path}.body`)} />
          </>
        )
      case 'notes':
        return (
          <>
            <h2 class="mb-3 text-lg font-medium" {...edit(`${path}.title`)}>
              {section.title}
            </h2>
            <div class="relative" data-hover-list>
              <span class="hover-pill absolute rounded-lg bg-zinc-100 opacity-0 dark:bg-zinc-900/80" />
              {notes.map(({ note, path }) => (
                <a
                  href={`/blog/${note.slug}`}
                  class="relative -mx-3 block space-y-1 rounded-xl p-3"
                  {...edit(path)}
                >
                  <h3 class="dark:text-zinc-100">
                    {note.title}
                    {note.draft && <span class="text-zinc-500"> (draft)</span>}
                  </h3>
                  <p class="text-zinc-500 dark:text-zinc-400">
                    {note.description}
                  </p>
                </a>
              ))}
            </div>
          </>
        )
    }
  }

  return (
    <main class="space-y-24">
      {content.intro && (
        <section class="enter" style="--i:0">
          <Prose source={content.intro} {...edit('intro')} />
        </section>
      )}
      {content.sections
        .map((section, i) => ({ section, path: `sections.${i}` }))
        // A notes section with nothing in it yet would just be a heading.
        .filter(
          ({ section }) =>
            !section.hidden && (section.type !== 'notes' || notes.length > 0),
        )
        .map(({ section, path }, i) => (
          <section
            id={section.id}
            class="enter scroll-mt-12"
            style={`--i:${i + 1}`}
            data-section={section.type}
          >
            {render(section, path)}
          </section>
        ))}
    </main>
  )
}
