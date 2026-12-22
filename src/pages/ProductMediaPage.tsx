import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Images, Search } from 'lucide-react'
import { getAllProductImages, getProducts } from '../lib/data'
import { getErrorMessage } from '../lib/errors'
import { EmptyState, LoadingState, PageHeader } from '../components/ui/States'
import { ImageFrame } from '../components/ui/ImageFrame'
import { ProductImageManager } from '../components/media/ProductImageManager'
import { Badge } from '../components/ui/Badge'
import type { ProductImage, ProductWithCategory } from '../lib/types'

export function ProductMediaPage() {
  const [products, setProducts] = useState<ProductWithCategory[]>([])
  const [images, setImages] = useState<ProductImage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const load = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true)
    setError(null)
    try {
      const [allProducts, allImages] = await Promise.all([getProducts(), getAllProductImages()])
      setProducts(allProducts)
      setImages(allImages)
      setSelectedId((current) => current ?? allProducts[0]?.id ?? null)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load product media.'))
    } finally {
      if (showLoader) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(true)
  }, [load])

  const imagesByProduct = useMemo(() => {
    const map = new Map<string, ProductImage[]>()
    for (const image of images) {
      const list = map.get(image.product_id) ?? []
      list.push(image)
      map.set(image.product_id, list)
    }
    return map
  }, [images])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return products.filter(
      (p) =>
        !term ||
        p.name.toLowerCase().includes(term) ||
        (p.category?.name ?? '').toLowerCase().includes(term),
    )
  }, [products, search])

  const selected = products.find((p) => p.id === selectedId) ?? null

  return (
    <>
      <PageHeader
        eyebrow="Imagery"
        title="Product media"
        description="Upload, preview, arrange and maintain photographs stored in the Supabase mfh-store-images bucket."
      />

      {loading && <LoadingState label="Loading product media…" />}

      {error && (
        <div className="mfh-card border-danger/25 bg-danger-bg p-5 text-sm text-danger">{error}</div>
      )}

      {!loading && !error && products.length === 0 && (
        <EmptyState
          title="No products to manage"
          description="Create a product first, then return here to upload and arrange its images."
          icon={<Images className="size-5" />}
          action={
            <Link to="/products/new" className="text-sm font-semibold text-gold hover:text-ink">
              Create a product →
            </Link>
          }
        />
      )}

      {!loading && !error && products.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          <aside className="mfh-card flex max-h-[75svh] flex-col overflow-hidden">
            <div className="border-b border-line p-3.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted/70" />
                <input
                  className="mfh-input pl-9"
                  placeholder="Find a product…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Find a product for media management"
                />
              </div>
              <p className="mt-2 text-[11px] text-muted">{filtered.length} product(s)</p>
            </div>

            <div className="flex-1 divide-y divide-line overflow-y-auto">
              {filtered.map((product) => {
                const productImages = imagesByProduct.get(product.id) ?? []
                const isActive = product.id === selectedId
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => setSelectedId(product.id)}
                    className={`flex w-full items-center gap-3 px-3.5 py-3 text-left transition ${isActive ? 'bg-gold-light/60' : 'hover:bg-ivory/60'}`}
                  >
                    <ImageFrame
                      src={productImages[0]?.image_url}
                      alt={product.name}
                      className="size-11 shrink-0 rounded-sm border border-line"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">
                        {product.name}
                      </span>
                      <span className="block truncate text-[11px] text-muted">
                        {productImages.length} image{productImages.length === 1 ? '' : 's'} ·{' '}
                        {product.category?.name ?? 'Unassigned'}
                      </span>
                    </span>
                    {product.is_archived && <Badge tone="warning">Archived</Badge>}
                  </button>
                )
              })}
              {filtered.length === 0 && (
                <p className="px-4 py-6 text-center text-xs text-muted">No matching products.</p>
              )}
            </div>
          </aside>

          <section className="mfh-card p-5 sm:p-6">
            {selected ? (
              <>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">
                      Selected product
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
                      {selected.name}
                    </h2>
                    <p className="text-xs text-muted">
                      {selected.category?.name ?? 'Unassigned'} ·{' '}
                      {imagesByProduct.get(selected.id)?.length ?? 0} saved image(s)
                    </p>
                  </div>
                  <Link
                    to={`/products/${selected.id}/edit`}
                    className="text-xs font-semibold text-gold hover:text-ink"
                  >
                    Edit product details →
                  </Link>
                </div>
                <ProductImageManager
                  key={selected.id}
                  productId={selected.id}
                  productName={selected.name}
                  onChanged={() => void load(false)}
                />
              </>
            ) : (
              <EmptyState
                title="Select a product"
                description="Choose a product on the left to manage its images."
              />
            )}
          </section>
        </div>
      )}
    </>
  )
}
