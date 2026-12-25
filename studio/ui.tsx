import type { ComponentChildren } from 'preact'
import { createContext } from 'preact'
import { useContext, useRef, useState } from 'preact/hooks'
import type { Content } from '../src/content'
import { explain, upload } from './api'

export type Notify = (message: string, undo?: () => void) => void

export type Editor = {
  content: Content
  /** Replaces the value at a path such as "sections.0.items.2.title". */
  set: (path: string, value: unknown) => void
  replace: (content: Content) => void
  notify: Notify
}
export const EditorContext = createContext<Editor>(null!)
export const useEditor = () => useContext(EditorContext)

export const getAt = (root: unknown, path: string) =>
  path
    .split('.')
    .reduce<unknown>((v, key) => (v as Record<string, unknown>)?.[key], root)

export function setAt<T>(root: T, path: string, value: unknown): T {
  const [key, ...rest] = path.split('.')
  const copy = (Array.isArray(root) ? [...root] : { ...root }) as Record<
    string,
    unknown
  >
  copy[key] = rest.length ? setAt(copy[key], rest.join('.'), value) : value
  return copy as T
}

const cx = (...parts: (string | false | undefined)[]) =>
  parts.filter(Boolean).join(' ')

export function Button({
  kind = 'soft',
  class: extra,
  ...props
}: {
  kind?: 'solid' | 'soft' | 'plain'
  class?: string
  children: ComponentChildren
  onClick?: () => void
  disabled?: boolean
  type?: 'button' | 'submit'
  'aria-label'?: string
  'aria-pressed'?: boolean
  title?: string
}) {
  return (
    <button
      type="button"
      {...props}
      class={cx(
        'inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-1 text-sm transition-colors disabled:cursor-default disabled:opacity-50',
        kind === 'solid' &&
          'bg-zinc-950 text-zinc-50 not-disabled:hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-950 dark:not-disabled:hover:bg-zinc-300',
        kind === 'soft' &&
          'bg-zinc-100 text-zinc-950 not-disabled:hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:not-disabled:hover:bg-zinc-700',
        kind === 'plain' &&
          'px-2! text-zinc-600 not-disabled:hover:text-zinc-950 dark:text-zinc-400 dark:not-disabled:hover:text-zinc-50',
        extra,
      )}
    />
  )
}

export function Label({
  text,
  hint,
  children,
}: {
  text: string
  hint?: string
  children: ComponentChildren
}) {
  return (
    <label class="block">
      <span class="mb-1 block text-sm text-zinc-600 dark:text-zinc-400">
        {text}
      </span>
      {children}
      {hint && (
        <span class="mt-1 block text-sm text-zinc-500 dark:text-zinc-400">
          {hint}
        </span>
      )}
    </label>
  )
}

export function Field({
  path,
  label,
  hint,
  rows,
  type = 'text',
  placeholder,
}: {
  path: string
  label: string
  hint?: string
  rows?: number
  type?: 'text' | 'email' | 'date'
  placeholder?: string
}) {
  const { content, set } = useEditor()
  const props = {
    class: 'field',
    'data-path': path,
    value: String(getAt(content, path) ?? ''),
    placeholder,
    onInput: (e: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) =>
      set(path, e.currentTarget.value),
  }
  return (
    <Label text={label} hint={hint}>
      {rows ? (
        <textarea rows={rows} {...props} />
      ) : (
        <input {...props} type={type as 'text'} />
      )}
    </Label>
  )
}

export function Toggle({
  path,
  label,
  hint,
  invert,
}: {
  path: string
  label: string
  hint?: string
  invert?: boolean
}) {
  const { content, set } = useEditor()
  const on = !!getAt(content, path) !== !!invert
  return (
    <label class="flex cursor-pointer items-start justify-between gap-6">
      <span>
        {label}
        {hint && (
          <span class="block text-sm text-zinc-500 dark:text-zinc-400">
            {hint}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        class="peer sr-only"
        checked={on}
        onChange={(e) => set(path, e.currentTarget.checked !== !!invert)}
      />
      <span class="relative mt-0.5 h-5 w-9 shrink-0 rounded-full bg-zinc-300 transition-colors peer-checked:bg-zinc-950 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-zinc-400 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4 dark:bg-zinc-700 dark:peer-checked:bg-zinc-50 dark:peer-checked:after:bg-zinc-950" />
    </label>
  )
}

export function FileButton({
  size,
  onUploaded,
  children,
}: {
  size: { width: number; height?: number }
  onUploaded: (url: string, file: File) => void
  children: ComponentChildren
}) {
  const { notify } = useEditor()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  return (
    <>
      <input
        ref={input}
        type="file"
        class="hidden"
        accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
        onChange={async (e) => {
          const target = e.currentTarget
          const file = target.files?.[0]
          if (!file) return
          setBusy(true)
          try {
            onUploaded(await upload(file, size), file)
          } catch (err) {
            notify(explain(err))
          } finally {
            setBusy(false)
            target.value = ''
          }
        }}
      />
      <Button disabled={busy} onClick={() => input.current?.click()}>
        {busy ? 'Uploading' : children}
      </Button>
    </>
  )
}

export function ImageField({
  path,
  label,
  hint,
  size,
  shape,
}: {
  path: string
  label: string
  hint?: string
  size: { width: number; height?: number }
  shape: string
}) {
  const { content, set } = useEditor()
  const url = String(getAt(content, path) ?? '')
  return (
    <div data-path={path} tabIndex={-1} class="rounded-lg">
      <p class="mb-1 text-sm text-zinc-600 dark:text-zinc-400">{label}</p>
      <div class="flex items-center gap-3">
        {url && (
          <img
            src={url}
            alt=""
            class={cx(
              'bg-zinc-100 object-cover ring-1 ring-zinc-200/80 dark:bg-zinc-900 dark:ring-zinc-800',
              shape,
            )}
          />
        )}
        <FileButton size={size} onUploaded={(next) => set(path, next)}>
          {url ? 'Replace image' : 'Add image'}
        </FileButton>
        {url && (
          <Button kind="plain" onClick={() => set(path, '')}>
            Remove
          </Button>
        )}
      </div>
      {hint && (
        <p class="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{hint}</p>
      )}
    </div>
  )
}

const ICONS = {
  up: 'm18 15-6-6-6 6',
  down: 'm6 9 6 6 6-6',
  trash: 'M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  'eye-off':
    'm3 3 18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
}

export function IconButton({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: keyof typeof ICONS
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      class="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors not-disabled:hover:bg-zinc-100 not-disabled:hover:text-zinc-950 disabled:cursor-default disabled:opacity-30 dark:text-zinc-400 dark:not-disabled:hover:bg-zinc-800 dark:not-disabled:hover:text-zinc-50"
    >
      <svg
        class="size-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d={ICONS[icon]} />
      </svg>
    </button>
  )
}

/** Move and delete controls for one entry in a list. */
export function RowTools({
  path,
  index,
  name,
}: {
  path: string
  index: number
  name: string
}) {
  const { content, set, replace, notify } = useEditor()
  const items = getAt(content, path) as unknown[]
  const move = (by: number) => {
    const next = [...items]
    ;[next[index], next[index + by]] = [next[index + by], next[index]]
    set(path, next)
  }
  return (
    <div class="flex">
      <IconButton
        icon="up"
        label={`Move ${name} up`}
        disabled={index === 0}
        onClick={() => move(-1)}
      />
      <IconButton
        icon="down"
        label={`Move ${name} down`}
        disabled={index === items.length - 1}
        onClick={() => move(1)}
      />
      <IconButton
        icon="trash"
        label={`Delete ${name}`}
        onClick={() => {
          set(
            path,
            items.filter((_, i) => i !== index),
          )
          notify(`Deleted ${name}`, () => replace(content))
        }}
      />
    </div>
  )
}

export function Disclosure({
  id,
  open,
  onToggle,
  title,
  detail,
  tools,
  children,
}: {
  id: string
  open: boolean
  onToggle: () => void
  title: string
  detail?: string
  tools?: ComponentChildren
  children: ComponentChildren
}) {
  return (
    <div
      data-path={id}
      class="rounded-2xl border border-zinc-200 dark:border-zinc-800"
    >
      <div class="flex items-center gap-2 pr-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          class="min-w-0 flex-1 cursor-pointer rounded-2xl py-3 pl-4 text-left"
        >
          <span class="block truncate">{title}</span>
          {detail && (
            <span class="block truncate text-sm text-zinc-500 dark:text-zinc-400">
              {detail}
            </span>
          )}
        </button>
        {tools}
      </div>
      {open && <div class="space-y-4 px-4 pt-1 pb-4">{children}</div>}
    </div>
  )
}
