import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Archive,
  Eye,
  Flame,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
} from 'lucide-react'
import { getAllProductImages, getCategories, getProducts } from '../lib/data'
import {
  permanentlyDeleteProduct,
  restoreProduct,
} from '../lib/actions'
import { getErrorMessage } from '../lib/errors'
import { formatDate, formatPrice } from '../lib/format'
import { supabase } from '../lib/supabase'
import { useToastStore } from '../store/toastStore'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState, LoadingState, PageHeader } from '../components/ui/States'
import { ImageFrame } from '../components/ui/ImageFrame'
import { Modal } from '../components/ui/Modal'
import { Pagination } from '../components/ui/Pagination'
import type { Category, ProductImage, ProductWithCategory } from '../lib/types'

const PAGE_SIZE = 12

export function ProductsPage() {
  const [searchParams] = useSearchParams()
  const [products, setProducts] = useState<ProductWithCategory[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [imagesByProduct, setImagesByProduct] = useState<Map<string, ProductImage[]>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [featuredFilter, setFeaturedFilter] = useState<'all' | 'featured' | 'standard'>(
    searchParams.get('featured') === 'true' ? 'featured' : 'all',
  )
  const [status, setStatus] = useState<'active' | 'archived' | 'all'>('active')
  const [page, setPage] = useState(1)

  const [detail, setDetail] = useState<ProductWithCategory | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<ProductWithCategory | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ProductWithCategory | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const toast = useToastStore()

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [allProducts, activeCategories, allImages] = await Promise.all([
        getProducts(),
        getCategories({ archived: false }),
        getAllProductImages(),
      ])
      setProducts(allProducts)
      setCategories(activeCategories)
      const map = new Map<string, ProductImage[]>()
      for (const image of allImages) {
        const list = map.get(image.product_id) ?? []
        list.push(image)
        map.set(image.product_id, list)
      }
      setImagesByProduct(map)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load products.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return products.filter((product) => {
      if (status !== 'all' && product.is_archived !== (status === 'archived')) return false
      if (categoryId && product.category_id !== categoryId) return false
      if (featuredFilter === 'featured' && !product.featured) return false
      if (featuredFilter === 'standard' && product.featured) return false
      if (
        term &&
        !product.name.toLowerCase().includes(term) &&
        !product.slug.toLowerCase().includes(term) &&
        !(product.summary ?? '').toLowerCase().includes(term)
      ) {
        return false
      }
      return true
    })
  }, [products, search, categoryId, featuredFilter, status])

  useEffect(() => {
    setPage(1)
  }, [search, categoryId, featuredFilter, status])

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const nameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  )

  const toggleFlag = async (product: ProductWithCategory, field: 'featured' | 'popular') => {
    setBusyId(product.id)
    try {
      const nextValue = !product[field]
      const { error: updateError } = await supabase
        .from('products')
        .update({ [field]: nextValue })
        .eq('id', product.id)
      if (updateError) throw updateError
      toast.success(`${product.name}: ${field} ${nextValue ? 'enabled' : 'disabled'}.`)
      await load()
      setDetail((prev) => (prev?.id === product.id ? { ...prev, [field]: nextValue } : prev))
    } catch (err) {
      toast.error(getErrorMessage(err, `Could not update ${field} status.`))
    } finally {
      setBusyId(null)
    }
  }

  const handleArchive = async () => {
    if (!archiveTarget) return
    setBusyId(archiveTarget.id)
    try {
      const { error: updateError } = await supabase
        .from('products')
        .update({ is_archived: true, archived_at: new Date().toISOString() })
        .eq('id', archiveTarget.id)
      if (updateError) throw updateError
      toast.success(`"${archiveTarget.name}" archived.`)
      await load()
      setDetail(null)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not archive product.'))
    } finally {
      setBusyId(null)
      setArchiveTarget(null)
    }
  }

  const handleRestore = async (product: ProductWithCategory) => {
    setBusyId(product.id)
    try {
      await restoreProduct(product)
      toast.success(`"${product.name}" restored.`)
      await load()
      setDetail(null)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not restore product.'))
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    try {
      await permanentlyDeleteProduct(deleteTarget)
      toast.success(`"${deleteTarget.name}" permanently deleted.`)
      await load()
      setDetail(null)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not permanently delete product.'))
    } finally {
      setBusyId(null)
      setDeleteTarget(null)
    }
  }

  const activeCount = products.filter((p) => !p.is_archived).length
  const archivedCount = products.length - activeCount

  return (
    <>
      <PageHeader
        eyebrow="Catalogue"
        title="Products"
        description="Create and maintain the products shown on the customer storefront, including pricing, flags and imagery."
        actions={
          <Link to="/products/new">
            <Button icon={<Plus className="size-4" />}>New product</Button>
          </Link>
        }
      />

      <div className="mfh-card mb-5 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex w-fit rounded-sm border border-line bg-ivory p-1">
            {(['active', 'archived', 'all'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatus(tab)}
                className={`rounded-sm px-3 py-1.5 text-xs font-semibold capitalize transition ${status === tab ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
              >
                {tab}
                {tab === 'active' && ` (${activeCount})`}
                {tab === 'archived' && ` (${archivedCount})`}
              </button>
            ))}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3 lg:flex lg:items-center">
            <div className="relative sm:col-span-2 lg:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted/70" />
              <input
                className="mfh-input pl-9"
                placeholder="Search name, slug, summary…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search products"
              />
            </div>
            <select
              className="mfh-input lg:w-48"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <select
              className="mfh-input lg:w-40"
              value={featuredFilter}
              onChange={(e) =>
                setFeaturedFilter(e.target.value as 'all' | 'featured' | 'standard')
              }
              aria-label="Filter featured products"
            >
              <option value="all">All featured</option>
              <option value="featured">Featured only</option>
              <option value="standard">Not featured</option>
            </select>
          </div>
        </div>

        {loading && <LoadingState label="Loading products…" />}

        {error && <div className="p-5 text-sm text-danger">{error}</div>}

        {!loading && !error && filtered.length === 0 && (
          <div className="p-5">
            <EmptyState
              title="No products found"
              description={
                products.length === 0
                  ? 'Create your first product to start the catalogue.'
                  : 'Adjust your filters or search term to see more products.'
              }
              action={
                products.length === 0 ? (
                  <Link to="/products/new">
                    <Button icon={<Plus className="size-4" />}>New product</Button>
                  </Link>
                ) : undefined
              }
            />
          </div>
        )}

        {!loading && !error && paged.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-ivory/70 text-[11px] uppercase tracking-[0.1em] text-muted">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Product</th>
                    <th className="px-5 py-3 font-semibold">Category</th>
                    <th className="px-5 py-3 font-semibold">Price</th>
                    <th className="px-5 py-3 font-semibold">Flags</th>
                    <th className="px-5 py-3 font-semibold">Created</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {paged.map((product) => {
                    const primary = imagesByProduct.get(product.id)?.[0]?.image_url ?? null
                    const categoryName =
                      nameById.get(product.category_id) ?? product.category?.name ?? 'Unassigned'
                    return (
                      <tr key={product.id} className="transition hover:bg-ivory/40">
                        <td className="px-5 py-3">
                          <button
                            type="button"
                            onClick={() => setDetail(product)}
                            className="flex items-center gap-3 text-left font-medium text-ink hover:text-gold"
                          >
                            <ImageFrame
                              src={primary}
                              alt={product.name}
                              className="size-11 shrink-0 rounded-sm border border-line"
                            />
                            <span className="min-w-0">
                              <span className="block max-w-[230px] truncate">{product.name}</span>
                              <span className="block max-w-[230px] truncate font-mono text-[11px] font-normal text-muted">
                                /{product.slug}
                              </span>
                            </span>
                          </button>
                        </td>
                        <td className="px-5 py-3 text-ink-soft">
                          {categoryName}
                          {product.is_archived && product.archived_by_category_id && (
                            <span className="mt-1 block text-[11px] text-warning">
                              Archived by category trigger
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-ink-soft">
                          {formatPrice(product.price, product.pricing_type)}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void toggleFlag(product, 'featured')}
                              disabled={busyId === product.id}
                              title={product.featured ? 'Remove featured flag' : 'Mark as featured'}
                              aria-label={product.featured ? 'Remove featured flag' : 'Mark as featured'}
                              className={`rounded-sm border p-1.5 transition ${product.featured ? 'border-gold/40 bg-gold-light text-gold' : 'border-line bg-white text-muted/50 hover:text-gold'}`}
                            >
                              <Star className={`size-3.5 ${product.featured ? 'fill-current' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleFlag(product, 'popular')}
                              disabled={busyId === product.id}
                              title={product.popular ? 'Remove popular flag' : 'Mark as popular'}
                              aria-label={product.popular ? 'Remove popular flag' : 'Mark as popular'}
                              className={`rounded-sm border p-1.5 transition ${product.popular ? 'border-ink/20 bg-ivory text-ink' : 'border-line bg-white text-muted/50 hover:text-ink'}`}
                            >
                              <Flame className={`size-3.5 ${product.popular ? 'fill-current' : ''}`} />
                            </button>
                            {product.is_archived && <Badge tone="warning">Archived</Badge>}
                          </div>
                        </td>
                        <td className="px-5 py-3 text-xs text-muted">
                          {formatDate(product.created_at)}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="px-2"
                              aria-label="View details"
                              title="View details"
                              icon={<Eye className="size-4" />}
                              onClick={() => setDetail(product)}
                            />
                            <Link to={`/products/${product.id}/edit`}>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="px-2"
                                aria-label="Edit product"
                                title="Edit product"
                                icon={<Pencil className="size-4" />}
                              />
                            </Link>
                            {!product.is_archived ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="px-2"
                                aria-label="Archive product"
                                title="Archive product"
                                icon={<Archive className="size-4" />}
                                onClick={() => setArchiveTarget(product)}
                              />
                            ) : (
                              <>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="px-2"
                                  aria-label="Restore product"
                                  title="Restore product"
                                  icon={<RotateCcw className="size-4" />}
                                  onClick={() => void handleRestore(product)}
                                />
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="px-2 text-danger hover:bg-danger-bg hover:text-danger"
                                  aria-label="Permanently delete product"
                                  title="Permanently delete"
                                  icon={<Trash2 className="size-4" />}
                                  onClick={() => setDeleteTarget(product)}
                                />
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={filtered.length}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        onError={(err) => toast.error(getErrorMessage(err, 'Could not archive product.'))}
        title={`Archive "${archiveTarget?.name ?? ''}"?`}
        description="The product will be hidden from the storefront and moved to the Archive, where it can be restored or permanently deleted."
        confirmLabel="Archive product"
        destructive={false}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        onError={(err) => toast.error(getErrorMessage(err, 'Could not permanently delete product.'))}
        title={`Permanently delete "${deleteTarget?.name ?? ''}"?`}
        description="This cannot be undone. All of this product's image records and unused image files in storage will also be removed."
        confirmLabel="Permanently delete"
        requirePhrase={deleteTarget?.name}
      />

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.name ?? 'Product details'}
        subtitle={detail ? `/${detail.slug}` : undefined}
        size="lg"
        footer={
          detail && (
            <>
              <Button variant="secondary" onClick={() => setDetail(null)}>
                Close
              </Button>
              <Link to={`/products/${detail.id}/edit`}>
                <Button onClick={() => setDetail(null)} icon={<Pencil className="size-4" />}>
                  Edit product
                </Button>
              </Link>
            </>
          )
        }
      >
        {detail && (
          <div className="space-y-5 text-sm">
            <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
              <div className="space-y-2">
                {(imagesByProduct.get(detail.id) ?? []).slice(0, 4).map((image, index) => (
                  <ImageFrame
                    key={image.id}
                    src={image.image_url}
                    alt={image.alt_text ?? detail.name}
                    className={`w-full rounded-sm border border-line ${index === 0 ? 'h-36' : 'h-20'}`}
                  />
                ))}
                {(imagesByProduct.get(detail.id) ?? []).length === 0 && (
                  <ImageFrame
                    src={null}
                    className="h-36 w-full rounded-sm border border-line"
                  />
                )}
              </div>
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {detail.is_archived && <Badge tone="warning">Archived</Badge>}
                  {detail.featured && <Badge tone="gold">Featured</Badge>}
                  {detail.popular && <Badge tone="neutral">Popular</Badge>}
                  <Badge tone="neutral">{detail.pricing_type}</Badge>
                </div>
                <p className="font-display text-2xl font-semibold text-ink">
                  {formatPrice(detail.price, detail.pricing_type)}
                </p>
                <p className="text-ink-soft">{detail.summary}</p>
                <p className="leading-relaxed text-muted">{detail.description}</p>
                <dl className="grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs">
                  <div>
                    <dt className="text-muted">Category</dt>
                    <dd className="font-medium text-ink">
                      {nameById.get(detail.category_id) ?? detail.category?.name ?? '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Images</dt>
                    <dd className="font-medium text-ink">
                      {imagesByProduct.get(detail.id)?.length ?? 0}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Created</dt>
                    <dd className="font-medium text-ink">{formatDate(detail.created_at)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Last updated</dt>
                    <dd className="font-medium text-ink">{formatDate(detail.updated_at)}</dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
              <InfoBlock label="Fabrics" value={detail.fabrics?.join(', ')} />
              <InfoBlock label="Colours" value={detail.colours?.join(', ')} />
              <InfoBlock label="Production" value={detail.production} />
              <InfoBlock label="Sizing" value={detail.sizing} />
            </div>

            {detail.customisation?.length > 0 && (
              <div className="border-t border-line pt-4">
                <p className="mfh-label">Customisation options</p>
                <ul className="space-y-1.5">
                  {detail.customisation.map((opt, i) => (
                    <li key={`${opt.id}-${i}`} className="text-xs text-ink-soft">
                      <strong className="font-semibold text-ink">{opt.label}:</strong>{' '}
                      {opt.choices.join(', ') || '—'}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  )
}

function InfoBlock({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-sm border border-line bg-ivory/50 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="mt-1 text-xs leading-relaxed text-ink-soft">{value || '—'}</p>
    </div>
  )
}
