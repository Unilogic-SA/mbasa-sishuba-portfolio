import { raw } from 'hono/html'
import type { Note } from '../content'
import { markdown } from '../markdown'
import { noEdit, type Edit } from './page'

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })

export function NotePage({
  note,
  path = '',
  edit = noEdit,
}: {
  note: Note
  path?: string
  edit?: Edit
}) {
  const minutes = Math.round(note.body.split(/\s+/).length / 220)
  const meta = [
    note.date && formatDate(note.date),
    minutes > 1 && `${minutes} min read`,
  ].filter(Boolean)
  return (
    <>
      <div class="top-fade pointer-events-none fixed inset-x-0 top-0 z-10 h-12 bg-white/60 backdrop-blur-xl dark:bg-zinc-950/60" />
      <div class="progress fixed inset-x-0 top-0 z-20 h-0.5 origin-left bg-gray-300 dark:bg-zinc-600" />
      <main class="mt-16 pb-20">
        <div class="flex items-baseline justify-between gap-6">
          <h1 class="text-xl font-medium" {...edit(`${path}.title`)}>
            {note.title}
          </h1>
          <button
            type="button"
            data-copy-url
            class="shrink-0 cursor-pointer text-sm text-zinc-500 transition-colors hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
          >
            <span class="morph" aria-live="polite">
              Cop<span data-idle>y</span>
              <span data-done hidden>
                ied
              </span>
            </span>{' '}
            URL
          </button>
        </div>
        {meta.length > 0 && (
          <p class="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {meta.join(', ')}
          </p>
        )}
        <article
          class="prose prose-gray prose-h4:prose-base dark:prose-invert prose-h1:text-xl prose-h1:font-medium prose-h2:mt-12 prose-h2:scroll-m-20 prose-h2:text-lg prose-h2:font-medium prose-h3:text-base prose-h3:font-medium prose-h4:font-medium prose-strong:font-medium prose-img:rounded-xl mt-6 max-w-none"
          {...edit(`${path}.body`)}
        >
          {raw(markdown(note.body))}
        </article>
      </main>
    </>
  )
}

export const NotFound = () => (
  <main class="enter" style="--i:0">
    <h1 class="mb-5 text-lg font-medium">This page is out of scope</h1>
    <p class="text-zinc-600 dark:text-zinc-400">
      It may have moved, or it was never in the brief.{' '}
      <a class="underline dark:text-zinc-300" href="/">
        Back to the homepage
      </a>
    </p>
  </main>
)
