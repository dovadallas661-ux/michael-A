import { NavLink } from 'react-router-dom'
import {
  Archive,
  ArrowUpRight,
  HelpCircle,
  Images,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Package,
  Settings,
  ShoppingBag,
  Tags,
  Users,
  X,
} from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { STOREFRONT_URL } from '../../lib/config'

const primaryNav = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/media', label: 'Product Media', icon: Images },
  { to: '/settings', label: 'Store Settings', icon: Settings },
  { to: '/archive', label: 'Archive', icon: Archive },
  { to: '/help', label: 'Help', icon: HelpCircle },
]

const unavailableNav = [
  { label: 'Orders', icon: ShoppingBag },
  { label: 'Customers', icon: Users },
  { label: 'Messages', icon: MessageSquare },
]

export function Sidebar({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const user = useAuthStore((s) => s.user)
  const signOut = useAuthStore((s) => s.signOut)

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-ink/45 lg:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col border-r border-line bg-paper transition-transform duration-200 ease-out lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex h-[88px] items-center justify-between border-b border-line px-6">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center border border-gold font-display text-[17px] tracking-[-0.06em] text-gold">
              MF
            </span>
            <div className="leading-tight">
              <p className="font-display text-[22px] font-semibold leading-none tracking-[-0.01em] text-ink">
                Michael Fashion Hub
              </p>
              <p className="mt-1.5 text-[8px] font-medium uppercase tracking-[0.22em] text-muted">
                Administration
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="p-1.5 text-muted hover:bg-ivory hover:text-ink lg:hidden"
          >
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 py-6" aria-label="Main navigation">
          <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
            Management
          </p>
          <ul className="space-y-0.5">
            {primaryNav.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center gap-3 border-l-2 px-3 py-2.5 text-[13px] transition ${
                      isActive
                        ? 'border-gold bg-ivory text-ink'
                        : 'border-transparent text-muted hover:bg-ivory/60 hover:text-ink'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon className={`size-[17px] ${isActive ? 'text-gold' : 'text-muted/80'}`} />
                      <span>{label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
              Not yet configured
            </p>
            <ul className="space-y-0.5">
              {unavailableNav.map(({ label, icon: Icon }) => (
                <li key={label}>
                  <div
                    aria-disabled="true"
                    title="No data source exists in Supabase for this module yet. See Help for details."
                    className="flex items-center gap-3 border-l-2 border-transparent px-3 py-2.5 text-[13px] text-muted/50"
                  >
                    <Icon className="size-[17px]" />
                    <span className="flex-1">{label}</span>
                    <span className="border border-line px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-muted/70">
                      Off
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="space-y-3 border-t border-line bg-ivory/40 px-5 py-5">
          <a
            href={STOREFRONT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between border border-line bg-white px-3 py-2.5 text-[11px] font-medium uppercase tracking-[0.06em] text-ink-soft transition hover:border-gold/60 hover:text-ink"
            aria-label="Visit customer storefront (opens in a new tab)"
          >
            <span>Visit Storefront</span>
            <ArrowUpRight className="size-4 text-gold" />
          </a>
          <div className="border border-line bg-white px-3 py-2.5">
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-gold">
              Administrator
            </p>
            <p className="mt-1 truncate text-xs text-ink" title={user?.email ?? ''}>
              {user?.email ?? 'Signed in'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex w-full items-center gap-2.5 px-1 py-2 text-[11px] font-medium uppercase tracking-[0.06em] text-muted transition hover:text-danger"
          >
            <LogOut className="size-4" />
            Sign out
          </button>
        </div>
      </aside>
    </>
  )
}
