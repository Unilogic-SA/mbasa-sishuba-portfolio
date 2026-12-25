import { render } from 'preact'
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Content } from '../src/content'
import {
  ApiError,
  deriveKey,
  explain,
  get,
  newSalt,
  render as renderPreview,
  send,
  type State,
} from './api'
import { HistoryPanel, NotesPanel, PagePanel, SettingsPanel } from './panels'
import { Button, EditorContext, Label, setAt } from './ui'

type Auth = { claimed: boolean; salt: string; signedIn: boolean }

function Root() {
  const [auth, setAuth] = useState<Auth | null>(null)
  const [state, setState] = useState<State | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setError('')
      const next = await get<Auth>('auth')
      if (next.signedIn) setState(await get<State>('state'))
      setAuth(next)
    } catch (e) {
      setError(explain(e))
    }
  }, [])
  useEffect(() => void load(), [])

  if (error)
    return (
      <Centered>
        <p class="mb-5">{error}</p>
        <Button onClick={load}>Try again</Button>
      </Centered>
    )
  if (!auth) return null
  if (auth.signedIn && state)
    return (
      <Editor
        initial={state}
        onSignOut={async () => {
          await send('POST', 'logout').catch(() => {})
          location.reload()
        }}
      />
    )
  return (
    <Centered>
      <SignIn claimed={auth.claimed} onDone={load} />
    </Centered>
  )
}

const Centered = ({ children }: { children: preact.ComponentChildren }) => (
  <main class="mx-auto max-w-sm px-4 pt-[20vh]">{children}</main>
)

const setupCode = new URLSearchParams(location.hash.slice(1)).get('setup') ?? ''

function SignIn({ claimed, onDone }: { claimed: boolean; onDone: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const setup = !!setupCode && location.hash.includes('setup')

  if (!claimed && !setup)
    return (
      <>
        <h1 class="mb-3 text-lg font-medium">Studio isn't set up yet</h1>
        <p class="text-zinc-600 dark:text-zinc-400">
          Open the setup link you were given to choose a password.
        </p>
      </>
    )

  return (
    <form
      class="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        const password = String(
          new FormData(e.currentTarget).get('password') ?? '',
        )
        setBusy(true)
        setError('')
        try {
          if (setup) {
            const salt = newSalt()
            const key = await deriveKey(password, salt)
            await send('POST', 'setup', { code: setupCode, salt, key })
            history.replaceState(null, '', '/studio')
          } else {
            const { salt } = await get<Auth>('auth')
            await send('POST', 'login', {
              key: await deriveKey(password, salt),
            })
          }
          onDone()
        } catch (err) {
          setError(explain(err))
          setBusy(false)
        }
      }}
    >
      <h1 class="text-lg font-medium">
        {setup ? 'Choose a password' : 'Sign in to Studio'}
      </h1>
      <Label
        text="Password"
        hint={
          setup
            ? 'At least 12 characters. The setup link stops working once you save.'
            : undefined
        }
      >
        <input
          class="field"
          type="password"
          name="password"
          required
          autofocus
          minLength={setup ? 12 : undefined}
          autocomplete={setup ? 'new-password' : 'current-password'}
        />
      </Label>
      {error && <p role="alert">{error}</p>}
      <Button kind="solid" type="submit" disabled={busy}>
        {setup
          ? busy
            ? 'Saving password'
            : 'Save password'
          : busy
            ? 'Signing in'
            : 'Sign in'}
      </Button>
      {setup && claimed && (
        <p class="text-sm text-zinc-500 dark:text-zinc-400">
          Already chose one?{' '}
          <a class="underline" href="/studio">
            Sign in instead
          </a>
        </p>
      )}
    </form>
  )
}

const TABS = ['Page', 'Notes', 'Settings', 'History'] as const
type Tab = (typeof TABS)[number]
type Toast = { message: string; undo?: () => void }

function Editor({
  initial,
  onSignOut,
}: {
  initial: State
  onSignOut: () => void
}) {
  const [state, setState] = useState(initial)
  const [content, setContent] = useState(initial.draft ?? initial.content)
  const [tab, setTab] = useState<Tab>('Page')
  const [note, setNote] = useState('')
  const [open, setOpen] = useState(new Set<string>())
  const [toast, setToast] = useState<Toast | null>(null)
  const [saving, setSaving] = useState<'saved' | 'saving' | 'failed'>('saved')
  const [publishing, setPublishing] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [expired, setExpired] = useState(false)
  const [pane, setPane] = useState<'edit' | 'preview'>('edit')
  const [phone, setPhone] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  const [frameReady, setFrameReady] = useState(0)

  const latest = useRef(content)
  latest.current = content
  const sent = useRef(content)

  const changed = useMemo(
    () => JSON.stringify(content) !== JSON.stringify(state.content),
    [content, state],
  )

  const notify = useCallback(
    (message: string, undo?: () => void) => setToast({ message, undo }),
    [],
  )
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(setToast, toast.undo ? 8000 : 5000, null)
    return () => clearTimeout(timer)
  }, [toast])

  const fail = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.code === 'signin') setExpired(true)
    else notify(explain(e))
  }, [])

  // Drafts save themselves, one request at a time so they can't land out of
  // order.
  const queue = useRef(Promise.resolve())
  const saveDraft = useCallback(() => {
    const run = async () => {
      const next = latest.current
      if (sent.current === next) return
      setSaving('saving')
      try {
        await send('PUT', 'draft', next)
        sent.current = next
        setSaving(latest.current === next ? 'saved' : 'saving')
      } catch (e) {
        setSaving('failed')
        if (e instanceof ApiError && e.code === 'signin') setExpired(true)
      }
    }
    return (queue.current = queue.current.then(run))
  }, [])
  useEffect(() => {
    if (sent.current === content) return
    setSaving('saving')
    const timer = setTimeout(saveDraft, 700)
    return () => clearTimeout(timer)
  }, [content])
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (sent.current !== latest.current) e.preventDefault()
    }
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [])

  // Preview
  const viewing = tab === 'Notes' ? note : ''
  const tell = (message: unknown) =>
    frame.current?.contentWindow?.postMessage(message, location.origin)
  useEffect(() => {
    if (!frameReady) return
    let stale = false
    const timer = setTimeout(async () => {
      try {
        const html = await renderPreview(content, viewing)
        if (!stale) tell({ html })
      } catch (e) {
        if (e instanceof ApiError && e.code === 'signin') setExpired(true)
      }
    }, 150)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [content, viewing, frameReady])

  const toggle = useCallback(
    (id: string, on?: boolean) =>
      setOpen((prev) => {
        const next = new Set(prev)
        if (on ?? !next.has(id)) next.add(id)
        else next.delete(id)
        return next
      }),
    [],
  )

  // Something was clicked in the preview: open the matching field.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow
      )
        return
      if (e.data?.ready) return setFrameReady((n) => n + 1)
      if (typeof e.data?.edit !== 'string') return
      const path: string = e.data.edit
      const [root, a, , b] = path.split('.')
      if (root === 'notes') {
        setTab('Notes')
        setNote(latest.current.notes[+a]?.id ?? '')
      } else {
        setTab('Page')
        const section = root === 'sections' && latest.current.sections[+a]
        if (section) {
          toggle(section.id, true)
          if (b !== undefined && 'items' in section)
            toggle(section.items[+b].id, true)
        }
      }
      setPane('edit')
      setTimeout(() => {
        const target = document.querySelector<HTMLElement>(
          `[data-path="${CSS.escape(path)}"]`,
        )
        if (!target) return
        const input = target.matches('input, textarea')
          ? target
          : (target.querySelector<HTMLElement>('input.field, textarea') ??
            target)
        target.scrollIntoView({ block: 'center' })
        input.focus({ preventScroll: true })
        target.classList.remove('found')
        void target.offsetWidth
        target.classList.add('found')
      }, 50)
    }
    addEventListener('message', onMessage)
    return () => removeEventListener('message', onMessage)
  }, [])

  const publish = async (force = false) => {
    if (publishing) return
    setPublishing(true)
    setConflict(false)
    try {
      await queue.current
      const sending = latest.current
      const next = await send<State>('POST', 'publish', {
        content: sending,
        rev: state.rev,
        force,
      })
      setState(next)
      if (latest.current === sending) {
        // The server tidies things like page addresses, so take its copy.
        sent.current = next.content
        setContent(next.content)
        setSaving('saved')
      }
      notify('Published. It can take a minute to show everywhere.')
    } catch (e) {
      if (e instanceof ApiError && e.code === 'conflict') setConflict(true)
      else fail(e)
    } finally {
      setPublishing(false)
    }
  }

  const discard = () => {
    const before = content
    setContent(state.content)
    notify('Draft discarded', () => setContent(before))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        void saveDraft()
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  const editor = {
    content,
    set: (path: string, value: unknown) =>
      setContent((c) => setAt(c, path, value)),
    replace: (next: Content) => setContent(next),
    notify,
  }

  const status =
    saving === 'failed'
      ? "Draft not saved. It'll retry when you next edit."
      : saving === 'saving'
        ? 'Saving draft'
        : changed
          ? 'Draft saved'
          : 'Up to date'

  return (
    <EditorContext.Provider value={editor}>
      <div class="fixed inset-0 flex flex-col overflow-clip">
        <header class="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-zinc-100 px-4 py-2.5 dark:border-zinc-800">
          <h1 class="font-medium">Studio</h1>
          <p
            role="status"
            class="mr-auto text-sm text-zinc-500 dark:text-zinc-400"
          >
            {status}
          </p>
          <span class="flex lg:hidden">
            <Button
              kind="plain"
              onClick={() => setPane(pane === 'edit' ? 'preview' : 'edit')}
            >
              {pane === 'edit' ? 'Preview' : 'Edit'}
            </Button>
          </span>
          <a
            href="/"
            target="_blank"
            class="hidden px-2 text-sm text-zinc-600 hover:text-zinc-950 sm:inline dark:text-zinc-400 dark:hover:text-zinc-50"
          >
            View site
          </a>
          <Button
            kind="solid"
            disabled={!changed || publishing}
            onClick={() => publish()}
          >
            {publishing ? 'Publishing' : 'Publish'}
          </Button>
        </header>

        {conflict && (
          <div
            role="alert"
            class="flex flex-wrap items-center gap-3 border-b border-zinc-100 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <p class="mr-auto">
              The site was published from another tab or device since you opened
              this one.
            </p>
            <Button onClick={() => location.reload()}>Load latest</Button>
            <Button onClick={() => publish(true)}>Publish mine instead</Button>
          </div>
        )}

        <div class="flex min-h-0 flex-1">
          <div
            class={`${pane === 'edit' ? 'flex' : 'hidden'} min-w-0 flex-1 flex-col lg:flex lg:max-w-lg`}
          >
            <nav
              aria-label="Editor"
              class="flex gap-1 border-b border-zinc-100 px-3 py-2 dark:border-zinc-800"
            >
              {TABS.map((name) => (
                <button
                  type="button"
                  aria-current={tab === name ? 'page' : undefined}
                  onClick={() => {
                    if (tab === name) setNote('')
                    setTab(name)
                  }}
                  class="cursor-pointer rounded-lg px-2.5 py-1 text-sm text-zinc-500 transition-colors hover:text-zinc-950 aria-[current]:bg-zinc-100 aria-[current]:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50 dark:aria-[current]:bg-zinc-800 dark:aria-[current]:text-zinc-50"
                >
                  {name}
                </button>
              ))}
            </nav>
            <main
              class="relative min-h-0 flex-1 overflow-y-auto px-4 pt-6 pb-24"
              onFocusCapture={(e) => {
                const path = (e.target as HTMLElement).dataset.path
                if (path) tell({ reveal: path })
              }}
            >
              {tab === 'Page' && <PagePanel open={open} toggle={toggle} />}
              {tab === 'Notes' && (
                <NotesPanel current={note} select={setNote} />
              )}
              {tab === 'Settings' && <SettingsPanel onSignOut={onSignOut} />}
              {tab === 'History' && (
                <HistoryPanel
                  state={state}
                  onDiscard={changed ? discard : undefined}
                />
              )}
            </main>
          </div>

          <div
            class={`${pane === 'preview' ? 'flex' : 'hidden'} min-w-0 flex-1 flex-col border-zinc-100 lg:flex lg:border-l dark:border-zinc-800`}
          >
            <div class="hidden items-center justify-between border-b border-zinc-100 px-4 py-2 text-sm lg:flex dark:border-zinc-800">
              <p class="py-1 text-zinc-500 dark:text-zinc-400">
                Click anything in the preview to edit it
              </p>
              <Button
                kind="plain"
                aria-pressed={phone}
                onClick={() => setPhone(!phone)}
              >
                {phone ? 'Full width' : 'Phone size'}
              </Button>
            </div>
            <div class="flex min-h-0 flex-1 justify-center bg-zinc-50 dark:bg-zinc-900">
              <iframe
                ref={frame}
                src="/studio/preview"
                title="Preview"
                class={`h-full w-full bg-white dark:bg-zinc-950 ${phone ? 'lg:max-w-[390px]' : ''}`}
              />
            </div>
          </div>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          class="fixed bottom-6 left-1/2 z-20 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-[1.25rem] bg-zinc-950 px-4 py-2 text-sm text-zinc-50 dark:bg-zinc-800"
        >
          {toast.message}
          {toast.undo && (
            <button
              type="button"
              class="cursor-pointer underline"
              onClick={() => {
                toast.undo!()
                setToast(null)
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}

      {expired && (
        <div class="fixed inset-0 z-30 bg-white dark:bg-zinc-950">
          <Centered>
            <SignIn
              claimed
              onDone={() => {
                setExpired(false)
                void saveDraft()
              }}
            />
          </Centered>
        </div>
      )}
    </EditorContext.Provider>
  )
}

render(<Root />, document.getElementById('app')!)
