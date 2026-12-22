import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Archive, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { getCategories, getProducts } from '../lib/data'
import {
  permanentlyDeleteCategory,
  permanentlyDeleteProduct,
  reassignArchivedProduct,
  restoreCategory,
  restoreProduct,
  type CategoryDeleteBlockedError,
  type ReferencedProduct,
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
import type { Category, ProductWithCategory } from '../lib/types'

export function ArchivePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') === 'products' ? 'products' : 'categories'

  const [archivedCategories, setArchivedCategories] = useState<Category[]>([])
  const [archivedProducts, setArchivedProducts] = useState<ProductWithCategory[]>([])
  const [activeCategories, setActiveCategories] = useState<Category[]>([])
  const [triggerProducts, setTriggerProducts] = useState<Map<string, string[]>>(new Map())
  const [primaryImages, setPrimaryImages] = useState<Map<string, string>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const [deleteCategory, setDeleteCategory] = useState<Category | null>(null)
  const [deleteProduct, setDeleteProduct] = useState<ProductWithCategory | null>(null)
  const [blockedModal, setBlockedModal] = useState<{
    category: Category
    products: ReferencedProduct[]
  } | null>(null)
  const [reassignments, setReassignments] = useState<Record<string, string>>({})

  const toast = useToastStore()

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [allCategories, allProducts, images] = await Promise.all([
        getCategories(),
        getProducts({ archived: true }),
        supabase
          .from('product_images')
          .select('product_id, image_url')
          .order('sort_order', { ascending: true }),
      ])
      if (images.error) throw images.error

      const archivedCats = allCategories.filter((c) => c.is_archived)
      const activeCats = allCategories.filter((c) => !c.is_archived)
      const archivedProds = allProducts.filter((p) => p.is_archived)

      const imageMap = new Map<string, string>()
      for (const image of images.data ?? []) {
        if (!imageMap.has(image.product_id)) imageMap.set(image.product_id, image.image_url)
      }
      setPrimaryImages(imageMap)

      const triggerMap = new Map<string, string[]>()
      if (archivedCats.length > 0) {
        const { data, error: triggerError } = await supabase
          .from('products')
          .select('id, name, archived_by_category_id')
          .in(
            'archived_by_category_id',
            archivedCats.map((c) => c.id),
          )
          .order('name')
        if (triggerError) throw triggerError
        for (const row of data ?? []) {
          if (!row.archived_by_category_id) continue
          const list = triggerMap.get(row.archived_by_category_id) ?? []
          list.push(row.name)
          triggerMap.set(row.archived_by_category_id, list)
        }
      }

      setArchivedCategories(archivedCats)
      setActiveCategories(activeCats)
      setArchivedProducts(archivedProds)
      setTriggerProducts(triggerMap)
      setReassignments({})
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load archive.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const activeCategoryIds = useMemo(
    () => new Set(activeCategories.map((c) => c.id)),
    [activeCategories],
  )

  const handleRestoreCategory = async (category: Category) => {
    setBusyId(category.id)
    try {
      await restoreCategory(category)
      toast.success(`"${category.name}" restored. Its products remain archived.`)
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not restore category.'))
    } finally {
      setBusyId(null)
    }
  }

  const handleDeleteCategory = async () => {
    if (!deleteCategory) return
    setBusyId(deleteCategory.id)
    try {
      await permanentlyDeleteCategory(deleteCategory)
      toast.success(`"${deleteCategory.name}" permanently deleted.`)
      await load()
    } catch (err) {
      const blocked = err as CategoryDeleteBlockedError
      if (blocked?.blockedBy?.length) {
        setBlockedModal({ category: deleteCategory, products: blocked.blockedBy })
      } else {
        toast.error(getErrorMessage(err, 'Could not permanently delete category.'))
      }
    } finally {
      setBusyId(null)
      setDeleteCategory(null)
    }
  }

  const handleRestoreProduct = async (product: ProductWithCategory) => {
    setBusyId(product.id)
    try {
      await restoreProduct(product)
      toast.success(`"${product.name}" restored.`)
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not restore product.'))
    } finally {
      setBusyId(null)
    }
  }

  const handleReassign = async (product: ProductWithCategory) => {
    const targetId = reassignments[product.id]
    if (!targetId || targetId === product.category_id) return
    setBusyId(product.id)
    try {
      await reassignArchivedProduct(product.id, targetId)
      const targetName = activeCategories.find((c) => c.id === targetId)?.name ?? 'category'
      toast.success(
        `"${product.name}" reassigned to "${targetName}". It remains archived; the database trigger cleared its archived-by-category link.`,
      )
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not reassign product.'))
    } finally {
      setBusyId(null)
    }
  }

  const handleDeleteProduct = async () => {
    if (!deleteProduct) return
    setBusyId(deleteProduct.id)
    try {
      await permanentlyDeleteProduct(deleteProduct)
      toast.success(`"${deleteProduct.name}" permanently deleted.`)
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not permanently delete product.'))
    } finally {
      setBusyId(null)
      setDeleteProduct(null)
    }
  }

  const setTab = (next: 'categories' | 'products') => {
    setSearchParams({ tab: next }, { replace: true })
  }

  return (
    <>
      <PageHeader
        eyebrow="Recovery & permanence"
        title="Archive"
        description="Restore categories or products, reassign archived products to an active category, or permanently remove records with explicit confirmation."
      />

      <div className="mb-5 inline-flex rounded-sm border border-line bg-white p-1">
        <button
          type="button"
          onClick={() => setTab('categories')}
          className={`rounded-sm px-4 py-2 text-xs font-semibold transition ${tab === 'categories' ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
        >
          Archived categories ({archivedCategories.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('products')}
          className={`rounded-sm px-4 py-2 text-xs font-semibold transition ${tab === 'products' ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
        >
          Archived products ({archivedProducts.length})
        </button>
      </div>

      {loading && <LoadingState label="Loading archive…" />}

      {error && (
        <div className="mfh-card border-danger/25 bg-danger-bg p-5 text-sm text-danger">{error}</div>
      )}

      {!loading && !error && tab === 'categories' && (
        archivedCategories.length === 0 ? (
          <EmptyState
            title="No archived categories"
            description="Categories you archive will appear here with restore and permanent delete controls."
            icon={<Archive className="size-5" />}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {archivedCategories.map((category) => {
              const affected = triggerProducts.get(category.id) ?? []
              return (
                <article key={category.id} className="mfh-card flex flex-col overflow-hidden">
                  <ImageFrame
                    src={category.cover_image_url}
                    alt={category.name}
                    className="h-36 w-full border-b border-line"
                  />
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-xl font-semibold text-ink">{category.name}</h3>
                      <Badge tone="warning">Archived</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Archived {formatDate(category.archived_at ?? category.updated_at)}
                    </p>

                    {affected.length > 0 && (
                      <div className="mt-3 rounded-sm border border-warning/25 bg-warning-bg/50 p-3">
                        <p className="text-xs font-semibold text-warning">
                          {affected.length} product{affected.length === 1 ? '' : 's'} auto-archived
                          by the category trigger
                        </p>
                        <ul className="mt-1.5 max-h-24 space-y-0.5 overflow-y-auto text-[11px] text-ink-soft">
                          {affected.map((name, i) => (
                            <li key={`${name}-${i}`}>• {name}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <p className="mt-3 text-[11px] leading-relaxed text-muted">
                      Restoring this category will not automatically restore its products.
                    </p>

                    <div className="mt-auto flex flex-wrap gap-2 pt-4">
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busyId === category.id}
                        icon={<RotateCcw className="size-3.5" />}
                        onClick={() => void handleRestoreCategory(category)}
                      >
                        Restore
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-danger hover:bg-danger-bg hover:text-danger"
                        icon={<Trash2 className="size-3.5" />}
                        onClick={() => setDeleteCategory(category)}
                      >
                        Permanently delete
                      </Button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )
      )}

      {!loading && !error && tab === 'products' && (
        archivedProducts.length === 0 ? (
          <EmptyState
            title="No archived products"
            description="Products you archive will appear here with restore, reassign and delete controls."
            icon={<Archive className="size-5" />}
          />
        ) : (
          <div className="mfh-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-ivory/70 text-[11px] uppercase tracking-[0.1em] text-muted">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Product</th>
                    <th className="px-5 py-3 font-semibold">Category</th>
                    <th className="px-5 py-3 font-semibold">Price</th>
                    <th className="px-5 py-3 font-semibold">Archived</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {archivedProducts.map((product) => {
                    const categoryIsActive = activeCategoryIds.has(product.category_id)
                    const suggested = reassignments[product.id] ?? ''
                    return (
                      <tr key={product.id} className="align-top">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <ImageFrame
                              src={primaryImages.get(product.id)}
                              alt={product.name}
                              className="size-12 shrink-0 rounded-sm border border-line"
                            />
                            <div className="min-w-0">
                              <p className="max-w-[220px] truncate font-medium text-ink">
                                {product.name}
                              </p>
                              <p className="max-w-[220px] truncate font-mono text-[11px] text-muted">
                                /{product.slug}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <p className="text-ink-soft">
                            {product.category?.name ?? 'Unassigned'}
                          </p>
                          {product.archived_by_category_id && (
                            <Badge tone="warning" className="mt-1">
                              Trigger archived
                            </Badge>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <select
                              className="mfh-input w-44 py-1.5 text-xs"
                              value={suggested}
                              onChange={(e) =>
                                setReassignments((prev) => ({
                                  ...prev,
                                  [product.id]: e.target.value,
                                }))
                              }
                              aria-label={`Reassign ${product.name}`}
                            >
                              <option value="">Reassign to…</option>
                              {activeCategories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={!suggested || busyId === product.id}
                              loading={busyId === product.id}
                              onClick={() => void handleReassign(product)}
                            >
                              Apply
                            </Button>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-ink-soft">
                          {formatPrice(product.price, product.pricing_type)}
                        </td>
                        <td className="px-5 py-4 text-xs text-muted">
                          {formatDate(product.archived_at ?? product.updated_at)}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<RotateCcw className="size-3.5" />}
                              disabled={!categoryIsActive || busyId === product.id}
                              title={
                                categoryIsActive
                                  ? 'Restore product'
                                  : 'Reassign to an active category before restoring'
                              }
                              onClick={() => void handleRestoreProduct(product)}
                            >
                              Restore
                            </Button>
                            <Link to={`/products/${product.id}/edit`}>
                              <Button
                                size="sm"
                                variant="ghost"
                                icon={<Pencil className="size-3.5" />}
                                title="Edit product"
                              />
                            </Link>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-danger hover:bg-danger-bg hover:text-danger"
                              icon={<Trash2 className="size-3.5" />}
                              title="Permanently delete"
                              onClick={() => setDeleteProduct(product)}
                            />
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      <ConfirmDialog
        open={Boolean(deleteCategory)}
        onClose={() => setDeleteCategory(null)}
        onConfirm={handleDeleteCategory}
        onError={(err) => toast.error(getErrorMessage(err, 'Could not permanently delete category.'))}
        title={`Permanently delete "${deleteCategory?.name ?? ''}"?`}
        description="This cannot be undone. Any products still referencing this category will block deletion; reassign or permanently delete them first."
        confirmLabel="Permanently delete"
        requirePhrase={deleteCategory?.name}
      />

      <ConfirmDialog
        open={Boolean(deleteProduct)}
        onClose={() => setDeleteProduct(null)}
        onConfirm={handleDeleteProduct}
        onError={(err) => toast.error(getErrorMessage(err, 'Could not permanently delete product.'))}
        title={`Permanently delete "${deleteProduct?.name ?? ''}"?`}
        description="This cannot be undone. All associated image records and unused storage files will also be removed."
        confirmLabel="Permanently delete"
        requirePhrase={deleteProduct?.name}
      />

      <Modal
        open={Boolean(blockedModal)}
        onClose={() => setBlockedModal(null)}
        title="Category cannot be deleted yet"
        subtitle="Products still reference this category"
        footer={
          <Button variant="secondary" onClick={() => setBlockedModal(null)}>
            Understood
          </Button>
        }
      >
        <p className="mb-3 text-sm text-ink-soft">
          Reassign or permanently delete these {blockedModal?.products.length} product(s) before
          deleting <strong>{blockedModal?.category.name}</strong>.
        </p>
        <ul className="max-h-64 divide-y divide-line overflow-y-auto rounded-sm border border-line">
          {blockedModal?.products.map((product) => (
            <li key={product.id} className="flex items-center justify-between gap-3 px-3.5 py-2 text-sm">
              <span className="truncate text-ink">{product.name}</span>
              <Badge tone={product.is_archived ? 'warning' : 'success'}>
                {product.is_archived ? 'Archived' : 'Active'}
              </Badge>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  )
}
