import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Archive, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react'
import { getCategories } from '../lib/data'
import {
  archiveCategory,
  permanentlyDeleteCategory,
  restoreCategory,
  type AffectedProduct,
  type CategoryDeleteBlockedError,
  type ReferencedProduct,
} from '../lib/actions'
import { getErrorMessage } from '../lib/errors'
import { formatDate } from '../lib/format'
import { supabase } from '../lib/supabase'
import { useToastStore } from '../store/toastStore'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState, LoadingState, PageHeader } from '../components/ui/States'
import { ImageFrame } from '../components/ui/ImageFrame'
import { Modal } from '../components/ui/Modal'
import { CategoryFormModal } from '../components/categories/CategoryFormModal'
import type { Category } from '../lib/types'

export function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [productCounts, setProductCounts] = useState<Map<string, { active: number; archived: number }>>(
    new Map(),
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [showArchived, setShowArchived] = useState(false)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<Category | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null)
  const [blockedModal, setBlockedModal] = useState<{
    category: Category
    products: ReferencedProduct[]
  } | null>(null)
  const [affectedModal, setAffectedModal] = useState<{
    category: Category
    products: AffectedProduct[]
  } | null>(null)

  const toast = useToastStore()

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [allCategories, allProducts] = await Promise.all([
        getCategories(),
        supabase.from('products').select('category_id, is_archived'),
      ])
      if (allProducts.error) throw allProducts.error

      const counts = new Map<string, { active: number; archived: number }>()
      for (const row of allProducts.data ?? []) {
        if (!row.category_id) continue
        const entry = counts.get(row.category_id) ?? { active: 0, archived: 0 }
        if (row.is_archived) entry.archived++
        else entry.active++
        counts.set(row.category_id, entry)
      }

      setCategories(allCategories)
      setProductCounts(counts)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load categories.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return categories.filter(
      (c) =>
        c.is_archived === showArchived &&
        (!term ||
          c.name.toLowerCase().includes(term) ||
          c.slug.toLowerCase().includes(term) ||
          (c.description ?? '').toLowerCase().includes(term)),
    )
  }, [categories, search, showArchived])

  const activeCount = categories.filter((c) => !c.is_archived).length
  const archivedCount = categories.length - activeCount

  const handleArchive = async () => {
    if (!archiveTarget) return
    try {
      const affected = await archiveCategory(archiveTarget)
      toast.success(`"${archiveTarget.name}" archived.`)
      setAffectedModal({ category: archiveTarget, products: affected })
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not archive category.'))
    } finally {
      setArchiveTarget(null)
    }
  }

  const handleRestore = async (category: Category) => {
    try {
      await restoreCategory(category)
      toast.success(`"${category.name}" restored. Its archived products remain archived.`)
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not restore category.'))
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await permanentlyDeleteCategory(deleteTarget)
      toast.success(`"${deleteTarget.name}" permanently deleted.`)
      await load()
    } catch (err) {
      const blocked = err as CategoryDeleteBlockedError
      if (blocked?.blockedBy?.length) {
        setBlockedModal({ category: deleteTarget, products: blocked.blockedBy })
      } else {
        toast.error(getErrorMessage(err, 'Could not permanently delete category.'))
      }
    } finally {
      setDeleteTarget(null)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Catalogue structure"
        title="Categories"
        description="Create, curate and archive independent categories. Cover images and descriptions are shared with the customer storefront."
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => { setEditing(null); setFormOpen(true) }}>
            New category
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-sm border border-line bg-white p-1">
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            className={`rounded-sm px-3.5 py-1.5 text-xs font-semibold transition ${!showArchived ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
          >
            Active ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            className={`rounded-sm px-3.5 py-1.5 text-xs font-semibold transition ${showArchived ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
          >
            Archived ({archivedCount})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted/70" />
          <input
            className="mfh-input pl-9"
            placeholder="Search by name or slug…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search categories"
          />
        </div>
      </div>

      {loading && <LoadingState label="Loading categories…" />}

      {error && (
        <div className="mfh-card border-danger/25 bg-danger-bg p-5 text-sm text-danger">{error}</div>
      )}

      {!loading && !error && visible.length === 0 && (
        <EmptyState
          title={showArchived ? 'No archived categories' : search ? 'No matches' : 'No categories yet'}
          description={
            showArchived
              ? 'Archived categories will appear here with their restore and permanent delete actions.'
              : search
                ? 'Try a different search term.'
                : 'Create your first category to organise the catalogue.'
          }
          action={
            !showArchived && !search ? (
              <Button icon={<Plus className="size-4" />} onClick={() => { setEditing(null); setFormOpen(true) }}>
                New category
              </Button>
            ) : undefined
          }
        />
      )}

      {!loading && !error && visible.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((category) => {
            const counts = productCounts.get(category.id) ?? { active: 0, archived: 0 }
            return (
              <article key={category.id} className="mfh-card flex flex-col overflow-hidden">
                <ImageFrame
                  src={category.cover_image_url}
                  alt={category.name ? `${category.name} cover` : 'Category cover'}
                  className="h-40 w-full border-b border-line"
                />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display text-xl font-semibold text-ink">{category.name}</h3>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-muted">/{category.slug}</p>
                    </div>
                    {category.is_archived && <Badge tone="warning">Archived</Badge>}
                  </div>

                  {category.description && (
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted">
                      {category.description}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-muted">
                    <span>
                      <strong className="font-semibold text-ink">{counts.active}</strong> active products
                    </span>
                    <span>Created {formatDate(category.created_at)}</span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {!category.is_archived ? (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Pencil className="size-3.5" />}
                          onClick={() => { setEditing(category); setFormOpen(true) }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Archive className="size-3.5" />}
                          onClick={() => setArchiveTarget(category)}
                        >
                          Archive
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<RotateCcw className="size-3.5" />}
                          onClick={() => void handleRestore(category)}
                        >
                          Restore
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-danger hover:bg-danger-bg hover:text-danger"
                          icon={<Trash2 className="size-3.5" />}
                          onClick={() => setDeleteTarget(category)}
                        >
                          Delete
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <CategoryFormModal
        open={formOpen}
        category={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => void load()}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        onError={(err) => toast.error(getErrorMessage(err, 'Could not archive category.'))}
        title={`Archive "${archiveTarget?.name ?? ''}"?`}
        description="The category will be hidden from the storefront. Any active products assigned to it are automatically archived by the database trigger and will need to be reassigned or restored individually."
        confirmLabel="Archive category"
        destructive={false}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        onError={(err) => toast.error(getErrorMessage(err, 'Could not permanently delete category.'))}
        title={`Permanently delete "${deleteTarget?.name ?? ''}"?`}
        description="This cannot be undone. The category must have no referencing products, including archived products. Its cover image file will also be removed if unused elsewhere."
        confirmLabel="Permanently delete"
        requirePhrase={deleteTarget?.name}
      />

      <Modal
        open={Boolean(affectedModal)}
        onClose={() => setAffectedModal(null)}
        title="Category archived"
        subtitle="Products automatically archived by the database trigger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAffectedModal(null)}>
              Close
            </Button>
            <Link to="/archive?tab=products">
              <Button onClick={() => setAffectedModal(null)}>Open Archive</Button>
            </Link>
          </>
        }
      >
        <p className="mb-3 text-sm text-ink-soft">
          {affectedModal?.products.length
            ? `The following ${affectedModal.products.length} product(s) were archived alongside "${affectedModal.category.name}". Reassign them to another active category before restoring them.`
            : `No active products were assigned to "${affectedModal?.category.name ?? ''}".`}
        </p>
        {affectedModal && affectedModal.products.length > 0 && (
          <ul className="max-h-64 divide-y divide-line overflow-y-auto rounded-sm border border-line">
            {affectedModal.products.map((product) => (
              <li key={product.id} className="px-3.5 py-2 text-sm text-ink">
                {product.name}
              </li>
            ))}
          </ul>
        )}
      </Modal>

      <Modal
        open={Boolean(blockedModal)}
        onClose={() => setBlockedModal(null)}
        title="Cannot delete this category"
        subtitle="Products still reference this category"
        footer={
          <Button variant="secondary" onClick={() => setBlockedModal(null)}>
            Understood
          </Button>
        }
      >
        <p className="mb-3 text-sm text-ink-soft">
          Reassign or permanently delete the following {blockedModal?.products.length} product(s)
          before permanently deleting <strong>{blockedModal?.category.name}</strong>. Deleting a
          category never deletes products automatically.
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
