import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Archive,
  ArrowRight,
  Images,
  Package,
  Plus,
  Settings,
  Sparkles,
  Tags,
} from 'lucide-react'
import { getDashboardData, type DashboardData } from '../lib/data'
import { getErrorMessage } from '../lib/errors'
import { formatDate, formatPrice } from '../lib/format'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { EmptyState, LoadingState, PageHeader } from '../components/ui/States'
import { ImageFrame } from '../components/ui/ImageFrame'
import { useAuthStore } from '../store/authStore'

const shortcuts = [
  { to: '/products/new', label: 'Add product', description: 'Create a new design', icon: Plus },
  { to: '/categories', label: 'Manage categories', description: 'Names and cover images', icon: Tags },
  { to: '/media', label: 'Product media', description: 'Upload and arrange photos', icon: Images },
  { to: '/settings', label: 'Store settings', description: 'Branding and announcements', icon: Settings },
]

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const user = useAuthStore((s) => s.user)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    void getDashboardData()
      .then((result) => {
        if (active) setData(result)
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Could not load dashboard information.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const stats = data
    ? [
        {
          label: 'Active products',
          value: data.activeProducts,
          icon: Package,
          tone: 'text-ink',
          to: '/products',
        },
        {
          label: 'Active categories',
          value: data.activeCategories,
          icon: Tags,
          tone: 'text-ink',
          to: '/categories',
        },
        {
          label: 'Featured products',
          value: data.featuredProducts,
          icon: Sparkles,
          tone: 'text-gold',
          to: '/products?featured=true',
        },
        {
          label: 'Archived products',
          value: data.archivedProducts,
          icon: Archive,
          tone: 'text-muted',
          to: '/archive?tab=products',
        },
        {
          label: 'Archived categories',
          value: data.archivedCategories,
          icon: Archive,
          tone: 'text-muted',
          to: '/archive?tab=categories',
        },
      ]
    : []

  return (
    <>
      <PageHeader
        eyebrow="House overview"
        title="Catalogue at a glance"
        description={
          user?.email
            ? `Live figures from your Supabase catalogue. Signed in as ${user.email}.`
            : 'Live figures from your Supabase catalogue.'
        }
        actions={
          <Link to="/products/new">
            <Button icon={<Plus className="size-4" />}>New product</Button>
          </Link>
        }
      />

      {loading && <LoadingState label="Loading live catalogue figures…" />}

      {error && (
        <div className="mfh-card border-danger/25 bg-danger-bg p-5 text-sm text-danger">
          {error}
        </div>
      )}

      {data && !loading && (
        <div className="space-y-8">
          <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-5">
            {stats.map((stat) => {
              const Icon = stat.icon
              return (
                <Link
                  key={stat.label}
                  to={stat.to}
                  className="mfh-card group flex flex-col justify-between p-5 transition hover:border-gold/50"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.11em] text-muted">
                      {stat.label}
                    </span>
                    <Icon className={`size-4 ${stat.tone}`} />
                  </div>
                  <div className="mt-6 flex items-end justify-between">
                    <span className="font-display text-4xl font-semibold leading-none text-ink">
                      {stat.value}
                    </span>
                    <ArrowRight className="size-4 text-muted/50 transition group-hover:translate-x-0.5 group-hover:text-gold" />
                  </div>
                </Link>
              )
            })}
          </section>

          <section>
            <h2 className="mfh-subheading mb-3.5">Quick actions</h2>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
              {shortcuts.map(({ to, label, description, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  className="mfh-card flex items-center gap-3.5 p-4 transition hover:border-gold/50"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-sm border border-gold/30 bg-gold-light text-gold">
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink">{label}</span>
                    <span className="block truncate text-xs text-muted">{description}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <section className="mfh-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="mfh-subheading">Recent products</h2>
                <p className="text-xs text-muted">Newest active catalogue entries</p>
              </div>
              <Link
                to="/products"
                className="inline-flex items-center gap-1 text-xs font-semibold text-gold transition hover:text-ink"
              >
                All products <ArrowRight className="size-3.5" />
              </Link>
            </div>

            {data.recentProducts.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No active products yet"
                  description="Create your first product to begin building the live catalogue."
                  action={
                    <Link to="/products/new">
                      <Button icon={<Plus className="size-4" />}>Add product</Button>
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-ivory/70 text-[11px] uppercase tracking-[0.1em] text-muted">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Product</th>
                      <th className="px-5 py-3 font-semibold">Category</th>
                      <th className="px-5 py-3 font-semibold">Price</th>
                      <th className="px-5 py-3 font-semibold">Flags</th>
                      <th className="px-5 py-3 font-semibold">Created</th>
                      <th className="px-5 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.recentProducts.map((product) => (
                      <tr key={product.id} className="transition hover:bg-ivory/40">
                        <td className="px-5 py-3">
                          <Link
                            to={`/products/${product.id}/edit`}
                            className="flex items-center gap-3 font-medium text-ink hover:text-gold"
                          >
                            <ImageFrame
                              src={product.primary_image_url}
                              alt={product.name}
                              className="size-10 shrink-0 rounded-sm border border-line"
                            />
                            <span className="max-w-[220px] truncate">{product.name}</span>
                          </Link>
                        </td>
                        <td className="px-5 py-3 text-ink-soft">
                          {product.category?.name ?? '—'}
                        </td>
                        <td className="px-5 py-3 text-ink-soft">
                          {formatPrice(product.price, product.pricing_type)}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex flex-wrap gap-1">
                            {product.featured && <Badge tone="gold">Featured</Badge>}
                            {product.popular && <Badge tone="neutral">New arrival</Badge>}
                            {!product.featured && !product.popular && (
                              <span className="text-muted">—</span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3 text-xs text-muted">
                          {formatDate(product.created_at)}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <Link
                            to={`/products/${product.id}/edit`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-gold hover:text-ink"
                          >
                            Edit <ArrowRight className="size-3" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  )
}
