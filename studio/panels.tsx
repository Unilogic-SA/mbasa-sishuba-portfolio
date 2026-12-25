import { useRef, useState } from 'preact/hooks'
import { slugify, type Section } from '../src/content'
import { duration, parseMonth } from '../src/dates'
import { deriveKey, explain, get, newSalt, send, type State } from './api'
import {
  Button,
  Disclosure,
  Field,
  FileButton,
  IconButton,
  ImageField,
  Label,
  RowTools,
  Toggle,
  useEditor,
} from './ui'
import type { Content } from '../src/content'

export type OpenState = {
  open: Set<string>
  toggle: (id: string, on?: boolean) => void
}

const newId = () => crypto.randomUUID().slice(0, 8)

const TYPES: Record<Section['type'], { name: string; about: string }> = {
  text: { name: 'Text', about: 'A heading and some writing' },
  work: { name: 'Experience', about: 'Roles with dates and a timeline' },
  projects: { name: 'Projects', about: 'Campaigns or builds, with images' },
  notes: { name: 'Notes', about: 'Lists your published notes' },
  connect: { name: 'Contact', about: 'A short message and link buttons' },
}

const blank = (type: Section['type']): Section => {
  const base = { id: newId(), hidden: false }
  switch (type) {
    case 'text':
      return { ...base, type, title: 'About', body: '' }
    case 'work':
      return { ...base, type, title: 'Experience', timeline: true, items: [] }
    case 'projects':
      return { ...base, type, title: 'Selected Projects', items: [] }
    case 'notes':
      return { ...base, type, title: 'Notes' }
    case 'connect':
      return { ...base, type, title: 'Connect', body: '', items: [] }
  }
}

const H = ({ children }: { children: string }) => (
  <h2 class="text-lg font-medium">{children}</h2>
)

const FORMAT_HINT = 'Use **bold** for bold and [text](link) for links.'

// Page

export function PagePanel({ open, toggle }: OpenState) {
  const { content, set } = useEditor()
  const [adding, setAdding] = useState(false)
  const add = (type: Section['type']) => {
    const section = blank(type)
    set('sections', [...content.sections, section])
    toggle(section.id, true)
    setAdding(false)
  }
  return (
    <div class="space-y-12">
      <section class="space-y-4">
        <H>Header</H>
        <Field path="site.name" label="Name" />
        <Field path="site.role" label="Role" />
        <ImageField
          path="site.avatar"
          label="Photo"
          size={{ width: 448, height: 448 }}
          shape="size-16 rounded-2xl"
        />
        <Field path="intro" label="Introduction" rows={4} hint={FORMAT_HINT} />
      </section>

      <section class="space-y-3">
        <H>Sections</H>
        {content.sections.map((section, i) => (
          <SectionEditor
            key={section.id}
            section={section}
            index={i}
            open={open}
            toggle={toggle}
          />
        ))}
        {adding ? (
          <div class="rounded-2xl border border-zinc-200 p-2 dark:border-zinc-800">
            {Object.entries(TYPES).map(([type, { name, about }]) => (
              <button
                type="button"
                onClick={() => add(type as Section['type'])}
                class="flex w-full cursor-pointer items-baseline justify-between gap-4 rounded-xl px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                {name}
                <span class="text-sm text-zinc-500 dark:text-zinc-400">
                  {about}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <Button onClick={() => setAdding(true)}>Add section</Button>
        )}
      </section>
    </div>
  )
}

function SectionEditor({
  section,
  index,
  open,
  toggle,
}: { section: Section; index: number } & OpenState) {
  const { set } = useEditor()
  const path = `sections.${index}`
  const name = section.title || TYPES[section.type].name
  return (
    <Disclosure
      id={path}
      open={open.has(section.id)}
      onToggle={() => toggle(section.id)}
      title={name}
      detail={section.hidden ? 'Hidden' : undefined}
      tools={
        <>
          <IconButton
            icon={section.hidden ? 'eye-off' : 'eye'}
            label={section.hidden ? `Show ${name}` : `Hide ${name}`}
            onClick={() => set(`${path}.hidden`, !section.hidden)}
          />
          <RowTools path="sections" index={index} name={name} />
        </>
      }
    >
      <Field path={`${path}.title`} label="Heading" />
      {(section.type === 'text' || section.type === 'connect') && (
        <Field path={`${path}.body`} label="Text" rows={3} hint={FORMAT_HINT} />
      )}
      {section.type === 'notes' && (
        <p class="text-sm text-zinc-500 dark:text-zinc-400">
          Write and edit notes in the Notes tab. This section stays off the page
          until a note is published.
        </p>
      )}
      {section.type === 'work' && (
        <Toggle
          path={`${path}.timeline`}
          label="Timeline view"
          hint="Adds a switch to see the same roles on a timeline"
        />
      )}
      {'items' in section && (
        <Items section={section} path={path} open={open} toggle={toggle} />
      )}
    </Disclosure>
  )
}

function Items({
  section,
  path,
  open,
  toggle,
}: {
  section: Extract<Section, { items: unknown }>
  path: string
} & OpenState) {
  const { set } = useEditor()
  const list = `${path}.items`
  const add = () => {
    const id = newId()
    if (section.type === 'work')
      // Newest role first, as on a CV.
      set(list, [
        {
          id,
          title: '',
          company: '',
          start: '',
          end: 'Present',
          link: '',
          summary: '',
        },
        ...section.items,
      ])
    else if (section.type === 'projects')
      set(list, [
        ...section.items,
        { id, title: '', description: '', link: '', image: '' },
      ])
    else set(list, [...section.items, { id, label: '', link: '' }])
    toggle(id, true)
  }
  const noun = { work: 'role', projects: 'project', connect: 'link' }[
    section.type
  ]
  const addButton = <Button onClick={add}>Add {noun}</Button>
  return (
    <div class="space-y-2">
      {section.type === 'work' && addButton}
      {section.items.map((item, i) => {
        const at = `${list}.${i}`
        const title = 'label' in item ? item.label : item.title
        return (
          <Disclosure
            key={item.id}
            id={at}
            open={open.has(item.id)}
            onToggle={() => toggle(item.id)}
            title={title || `New ${noun}`}
            detail={
              'company' in item
                ? [
                    item.company,
                    [item.start, item.end].filter(Boolean).join(' - '),
                  ]
                    .filter(Boolean)
                    .join(', ')
                : undefined
            }
            tools={<RowTools path={list} index={i} name={title || noun} />}
          >
            {'company' in item && (
              <>
                <Field path={`${at}.title`} label="Job title" />
                <Field path={`${at}.company`} label="Company" />
                <div class="grid grid-cols-2 gap-3">
                  <Field
                    path={`${at}.start`}
                    label="Start"
                    placeholder="Mar 2026"
                  />
                  <Field path={`${at}.end`} label="End" placeholder="Present" />
                </div>
                <DateNote start={item.start} end={item.end} />
                <Field
                  path={`${at}.link`}
                  label="Company website (optional)"
                  placeholder="https://"
                />
                <Field
                  path={`${at}.summary`}
                  label="What you did (optional)"
                  rows={2}
                />
              </>
            )}
            {'description' in item && (
              <>
                <Field path={`${at}.title`} label="Project name" />
                <Field
                  path={`${at}.description`}
                  label="Description"
                  rows={2}
                />
                <Field
                  path={`${at}.link`}
                  label="Link (optional)"
                  placeholder="https://"
                />
                <ImageField
                  path={`${at}.image`}
                  label="Image (optional)"
                  size={{ width: 1200 }}
                  shape="h-16 w-28 rounded-xl"
                />
              </>
            )}
            {'label' in item && (
              <>
                <Field path={`${at}.label`} label="Button text" />
                <Field
                  path={`${at}.link`}
                  label="Link or email address"
                  placeholder="https://"
                />
              </>
            )}
          </Disclosure>
        )
      })}
      {section.type !== 'work' && addButton}
    </div>
  )
}

function DateNote({ start, end }: { start: string; end: string }) {
  if (!start) return null
  const from = parseMonth(start)
  const to = parseMonth(end || start)
  const text =
    from === null || to === null
      ? 'To show on the timeline, write dates like "Mar 2026" or "Present".'
      : to < from
        ? 'The end date is before the start date.'
        : `${duration(from, to)} on the timeline`
  return <p class="text-sm text-zinc-500 dark:text-zinc-400">{text}</p>
}

// Notes

export function NotesPanel({
  current,
  select,
}: {
  current: string
  select: (id: string) => void
}) {
  const { content, set } = useEditor()
  const index = content.notes.findIndex((n) => n.id === current)

  if (index >= 0) return <NoteEditor index={index} close={() => select('')} />

  return (
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <H>Notes</H>
        <Button
          onClick={() => {
            const id = newId()
            set('notes', [
              {
                id,
                slug: '',
                title: '',
                description: '',
                body: '',
                date: new Date().toLocaleDateString('en-CA'),
                draft: true,
              },
              ...content.notes,
            ])
            select(id)
          }}
        >
          New note
        </Button>
      </div>
      {content.notes.length === 0 && (
        <p class="text-zinc-500 dark:text-zinc-400">
          No notes yet. Start one and keep it as a draft until it's ready.
        </p>
      )}
      {content.notes.map((note, i) => (
        <div
          key={note.id}
          class="flex items-center gap-2 rounded-2xl border border-zinc-200 pr-2 dark:border-zinc-800"
        >
          <button
            type="button"
            onClick={() => select(note.id)}
            class="min-w-0 flex-1 cursor-pointer rounded-2xl py-3 pl-4 text-left"
          >
            <span class="block truncate">{note.title || 'Untitled note'}</span>
            <span class="block truncate text-sm text-zinc-500 dark:text-zinc-400">
              {note.draft ? 'Draft' : `/blog/${note.slug}`}
            </span>
          </button>
          <RowTools path="notes" index={i} name={note.title || 'note'} />
        </div>
      ))}
    </div>
  )
}

function NoteEditor({ index, close }: { index: number; close: () => void }) {
  const { content, set } = useEditor()
  const note = content.notes[index]
  const path = `notes.${index}`
  const area = useRef<HTMLTextAreaElement>(null)

  const insert = (before: string, after = '', fallback = '') => {
    const el = area.current!
    const { selectionStart: from, selectionEnd: to, value } = el
    const text = value.slice(from, to) || fallback
    set(
      `${path}.body`,
      value.slice(0, from) + before + text + after + value.slice(to),
    )
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(
        from + before.length,
        from + before.length + text.length,
      )
    })
  }

  return (
    <div class="space-y-4">
      <Button onClick={close}>All notes</Button>
      <Field path={`${path}.title`} label="Title" />
      <Field
        path={`${path}.description`}
        label="Summary"
        rows={2}
        hint="Shown on the homepage, in search results and when the link is shared."
      />
      <div>
        <div class="mb-1 flex flex-wrap items-center gap-1">
          <span class="mr-auto text-sm text-zinc-600 dark:text-zinc-400">
            Note
          </span>
          <Button kind="plain" onClick={() => insert('\n## ', '\n', 'Heading')}>
            Heading
          </Button>
          <Button kind="plain" onClick={() => insert('**', '**', 'bold')}>
            Bold
          </Button>
          <Button
            kind="plain"
            onClick={() => insert('[', '](https://)', 'link text')}
          >
            Link
          </Button>
          <Button kind="plain" onClick={() => insert('\n- ', '\n', 'Item')}>
            List
          </Button>
          <FileButton
            size={{ width: 1400 }}
            onUploaded={(url, file) =>
              insert(
                '\n![',
                `](${url})\n`,
                file.name.replace(/\.\w+$/, '').replace(/[[\]()]/g, ''),
              )
            }
          >
            Add image
          </FileButton>
        </div>
        <textarea
          ref={area}
          aria-label="Note"
          class="field"
          rows={14}
          data-path={`${path}.body`}
          value={note.body}
          onInput={(e) => set(`${path}.body`, e.currentTarget.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'b') {
              e.preventDefault()
              insert('**', '**', 'bold')
            }
          }}
        />
      </div>
      <Toggle
        path={`${path}.draft`}
        invert
        label="Show on the site"
        hint="Off keeps this note as a draft, even after you publish"
      />
      <div class="grid grid-cols-2 gap-3">
        <Field path={`${path}.date`} label="Date (optional)" type="date" />
        <Field
          path={`${path}.slug`}
          label="Page address"
          placeholder={slugify(note.title) || 'my-note'}
        />
      </div>
    </div>
  )
}

// Settings

export function SettingsPanel({ onSignOut }: { onSignOut: () => void }) {
  const { content, replace, notify } = useEditor()
  const file = useRef<HTMLInputElement>(null)
  return (
    <div class="space-y-12">
      <section class="space-y-4">
        <H>Search and sharing</H>
        <Field
          path="site.description"
          label="Site description"
          rows={2}
          hint="Used by Google and link previews."
        />
        <ImageField
          path="site.shareImage"
          label="Share image"
          size={{ width: 1200, height: 630 }}
          shape="h-16 w-30 rounded-xl"
          hint="Shown when your link is posted on LinkedIn, WhatsApp or Slack."
        />
        <Field
          path="site.url"
          label="Site address (optional)"
          placeholder="https://"
          hint="Fill this in once you have your own domain."
        />
        <Field
          path="site.email"
          label="Email address"
          type="email"
          hint='Used by "Copy email address" in the command menu.'
        />
      </section>
      <section class="space-y-4">
        <H>Extras</H>
        <Toggle
          path="site.extras"
          label="Project tools"
          hint="Status check, small change requests and 9:16 safe zones, in the ⌘K menu"
        />
      </section>
      <section class="space-y-4">
        <H>Backup</H>
        <div class="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              const url = URL.createObjectURL(
                new Blob([JSON.stringify(content, null, 2)], {
                  type: 'application/json',
                }),
              )
              const a = document.createElement('a')
              a.href = url
              a.download = 'site-content.json'
              a.click()
              URL.revokeObjectURL(url)
            }}
          >
            Download content
          </Button>
          <input
            ref={file}
            type="file"
            accept="application/json"
            class="hidden"
            onChange={async (e) => {
              const target = e.currentTarget
              const text = await target.files?.[0]?.text()
              target.value = ''
              if (!text) return
              try {
                const next = JSON.parse(text) as Content
                if (
                  !next.site ||
                  !Array.isArray(next.sections) ||
                  !Array.isArray(next.notes)
                )
                  throw new Error('shape')
                replace(next)
                notify('Backup loaded as a draft', () => replace(content))
              } catch {
                notify("That file isn't a backup from Studio.")
              }
            }}
          />
          <Button onClick={() => file.current?.click()}>Load a backup</Button>
        </div>
      </section>
      <Password />
      <Button onClick={onSignOut}>Sign out</Button>
    </div>
  )
}

function Password() {
  const { notify } = useEditor()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <form
      class="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        const form = e.currentTarget
        const values = new FormData(form)
        setBusy(true)
        setError('')
        try {
          const auth = await get<{ salt: string }>('auth')
          const salt = newSalt()
          await send('POST', 'password', {
            current: await deriveKey(String(values.get('current')), auth.salt),
            salt,
            key: await deriveKey(String(values.get('next')), salt),
          })
          form.reset()
          notify('Password changed. Other devices are signed out.')
        } catch (err) {
          setError(explain(err))
        } finally {
          setBusy(false)
        }
      }}
    >
      <H>Password</H>
      <Label text="Current password">
        <input
          class="field"
          type="password"
          name="current"
          autocomplete="current-password"
          required
        />
      </Label>
      <Label text="New password" hint="At least 12 characters.">
        <input
          class="field"
          type="password"
          name="next"
          autocomplete="new-password"
          minLength={12}
          required
        />
      </Label>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>
        {busy ? 'Changing password' : 'Change password'}
      </Button>
    </form>
  )
}

// History

export function HistoryPanel({
  state,
  onDiscard,
}: {
  state: State
  onDiscard?: () => void
}) {
  const { content, replace, notify } = useEditor()
  const [busy, setBusy] = useState(0)
  const format = new Intl.DateTimeFormat('en-ZA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  return (
    <div class="space-y-3">
      <H>History</H>
      <p class="text-zinc-500 dark:text-zinc-400">
        {state.history.length
          ? 'The last 30 published versions. Restoring one loads it as a draft, so nothing changes on the site until you publish.'
          : 'Each time you publish, the version is kept here so you can go back to it.'}
      </p>
      {onDiscard && (
        <div class="flex items-center justify-between gap-4 rounded-2xl border border-zinc-200 py-3 pr-3 pl-4 dark:border-zinc-800">
          <span>Your draft, not published yet</span>
          <Button onClick={onDiscard}>Discard draft</Button>
        </div>
      )}
      {state.history.map((r) => (
        <div
          key={r.rev}
          class="flex items-center justify-between gap-4 rounded-2xl border border-zinc-200 py-3 pr-3 pl-4 dark:border-zinc-800"
        >
          <span>{format.format(r.at)}</span>
          {r.rev === state.rev ? (
            <span class="px-3 py-1 text-sm text-zinc-500 dark:text-zinc-400">
              On the site now
            </span>
          ) : (
            <Button
              disabled={busy === r.rev}
              onClick={async () => {
                setBusy(r.rev)
                try {
                  replace(await get<Content>(`revision/${r.rev}`))
                  notify('Version loaded as a draft', () => replace(content))
                } catch (e) {
                  notify(explain(e))
                } finally {
                  setBusy(0)
                }
              }}
            >
              Restore
            </Button>
          )}
        </div>
      ))}
    </div>
  )
}
