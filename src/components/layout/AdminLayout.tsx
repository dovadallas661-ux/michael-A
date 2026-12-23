import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ArrowUpRight, Menu } from 'lucide-react'
import { Sidebar } from './Sidebar'
import { STOREFRONT_URL } from '../../lib/config'

const sectionTitles: [string, string][] = [
  ['/', 'Overview'],
  ['/products', 'Products'],
  ['/categories', 'Categories'],
  ['/media', 'Product Media'],
  ['/settings', 'Store Settings'],
  ['/archive', 'Archive'],
  ['/help', 'Help'],
]

function titleForPath(pathname: string): string {
  const match = sectionTitles.find(([prefix]) =>
    prefix === '/' ? pathname === '/' : pathname.startsWith(prefix),
  )
  return match?.[1] ?? 'Administration'
}

export function AdminLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const location = useLocation()

  return (
    <div className="min-h-svh bg-paper">
      <Sidebar open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <div className="lg:pl-[272px]">
        <div className="hidden border-b border-[#2a2521] bg-espresso px-8 py-2 text-center text-[10px] uppercase tracking-[0.14em] text-[#f3eee6] lg:block">
          Administration &middot; Live catalogue management
        </div>
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-4 border-b border-line bg-paper/96 px-4 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
              className="border border-line bg-white p-2 text-ink transition hover:border-gold/50 lg:hidden"
            >
              <Menu className="size-5" />
            </button>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
                Michael Fashion Hub
              </p>
              <p className="font-display text-[22px] font-medium leading-tight tracking-[-0.01em] text-ink">
                {titleForPath(location.pathname)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <a
              href={STOREFRONT_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Visit customer storefront (opens in a new tab)"
              className="inline-flex items-center gap-1.5 border border-line bg-white px-2.5 py-2 text-[10px] font-medium uppercase tracking-[0.06em] text-ink-soft transition hover:border-gold/60 hover:text-ink sm:px-3 sm:text-[11px]"
            >
              <span className="hidden sm:inline">Visit Storefront</span>
              <span className="sm:hidden">Storefront</span>
              <ArrowUpRight className="size-3.5 text-gold" />
            </a>
            <span className="hidden items-center gap-2 text-[11px] text-muted md:inline-flex">
              <span className="size-1.5 rounded-full bg-success" />
              Live Supabase
            </span>
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-8 sm:py-9">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
