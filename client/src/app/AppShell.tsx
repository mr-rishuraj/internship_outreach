import { useEffect, useRef, useState } from 'react'
import { Outlet } from 'react-router'
import { Icon } from '../components/icons/Icon'
import { Button } from '../components/ui'
import { cn } from '../utils/cn'
import { SidebarNav } from './SidebarNav'
import { useTheme } from './useTheme'

const SIDEBAR_KEY = 'sidebar-collapsed'

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === 'true'
  } catch {
    return false
  }
}

/** True when the keyboard event started in a place where typing is expected. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

/**
 * Layout for every signed-in page: sidebar, top bar, and the page itself (Outlet).
 * Desktop: collapsible sidebar. Mobile (< md): sidebar becomes a drawer.
 */
export function AppShell() {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const { resolvedTheme, setPreference } = useTheme()

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_KEY, String(collapsed))
    } catch {
      // Not persisting is acceptable here.
    }
  }, [collapsed])

  // Keyboard: "/" focuses search (unless already typing), Escape closes the drawer.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === '/' && !isTypingTarget(event.target) && !event.metaKey && !event.ctrlKey) {
        event.preventDefault()
        searchRef.current?.focus()
      }
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark'

  return (
    <div className="flex min-h-dvh bg-background text-text">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-control focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:shadow-md"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface py-4 transition-[width] duration-200 md:flex',
          collapsed ? 'w-16' : 'w-56',
        )}
      >
        <div className={cn('mb-4 px-4 text-sm font-semibold tracking-tight', collapsed && 'sr-only')}>
          Command Centre
        </div>
        <SidebarNav collapsed={collapsed} />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative flex h-full w-64 flex-col border-r border-border bg-surface py-4 shadow-xl">
            <div className="mb-4 flex items-center justify-between px-4">
              <span className="text-sm font-semibold tracking-tight">Command Centre</span>
              <Button variant="ghost" size="sm" aria-label="Close menu" onClick={() => setDrawerOpen(false)}>
                <Icon name="close" />
              </Button>
            </div>
            <SidebarNav collapsed={false} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur md:px-6">
          <Button
            variant="ghost"
            size="sm"
            className="md:hidden"
            aria-label="Open menu"
            onClick={() => setDrawerOpen(true)}
          >
            <Icon name="menu" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="hidden md:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((value) => !value)}
          >
            <Icon name={collapsed ? 'chevronRight' : 'chevronLeft'} />
          </Button>

          <label className="relative flex max-w-md flex-1 items-center">
            <span className="sr-only">Search jobs, companies and contacts</span>
            <Icon name="search" size={16} className="pointer-events-none absolute left-3 text-text-subtle" />
            <input
              ref={searchRef}
              type="search"
              placeholder="Search jobs, companies, contacts"
              className="h-9 w-full rounded-control border border-border bg-surface pl-9 pr-10 text-sm placeholder:text-text-subtle focus:border-border-strong focus:outline-none"
            />
            <kbd className="pointer-events-none absolute right-2.5 hidden rounded border border-border px-1.5 text-xs text-text-subtle sm:block">
              /
            </kbd>
          </label>

          <div className="ml-auto">
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Switch to ${nextTheme} theme`}
              onClick={() => setPreference(nextTheme)}
            >
              <Icon name={resolvedTheme === 'dark' ? 'sun' : 'moon'} />
            </Button>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none">
          <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
