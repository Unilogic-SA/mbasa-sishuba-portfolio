// Runs before first paint so the right theme shows straight away.
{
  const root = document.documentElement
  const dark = matchMedia('(prefers-color-scheme: dark)')
  const apply = () => {
    let theme = 'system'
    try {
      theme = localStorage.theme || theme
      if (sessionStorage.seen) root.classList.add('seen')
      sessionStorage.seen = 1
    } catch {}
    const on = theme === 'dark' || (theme !== 'light' && dark.matches)
    root.dataset.theme = theme
    root.classList.toggle('dark', on)
    root.style.colorScheme = on ? 'dark' : 'light'
    document
      .querySelector('meta[name=theme-color]')
      ?.setAttribute('content', on ? '#09090b' : '#ffffff')
  }
  window.applyTheme = apply
  apply()
  dark.addEventListener('change', apply)
  addEventListener('storage', apply)
}
