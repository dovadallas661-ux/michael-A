import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Save } from 'lucide-react'
import { Button } from '../ui/Button'
import { FormField, ToggleField } from '../ui/FormField'
import { Badge } from '../ui/Badge'
import { ImageFrame } from '../ui/ImageFrame'
import { ProductImageManager } from '../media/ProductImageManager'
import { getCategories, getProductById, getProductImages } from '../../lib/data'
import { getErrorMessage } from '../../lib/errors'
import { isValidSlug, sanitizeSlugInput, slugify } from '../../lib/slug'
import { supabase } from '../../lib/supabase'
import { useToastStore } from '../../store/toastStore'
import { formatDate } from '../../lib/format'
import type { Category, ProductFormValues, ProductWithCategory } from '../../lib/types'

const emptyValues: ProductFormValues = {
  name: '',
  slug: '',
  category_id: '',
  featured: false,
  popular: false,
}

function toFormValues(product: ProductWithCategory): ProductFormValues {
  return {
    name: product.name,
    slug: product.slug,
    category_id: product.category_id,
    featured: product.featured,
    popular: product.popular,
  }
}

export function ProductForm({ productId }: { productId?: string }) {
  const [values, setValues] = useState<ProductFormValues>(emptyValues)
  const [product, setProduct] = useState<ProductWithCategory | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [slugEdited, setSlugEdited] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [thumbnail, setThumbnail] = useState<string | null>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToastStore()

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)

    void (async () => {
      try {
        const [activeCategories, existing] = await Promise.all([
          getCategories({ archived: false }),
          productId ? getProductById(productId) : Promise.resolve(null),
        ])
        if (!active) return

        if (productId && !existing) {
          setError('Product not found. It may have been permanently deleted.')
          return
        }

        // When editing an archived product whose category was archived, keep its category
        // selectable so the record can still be saved (and reassigning remains possible).
        let availableCategories = activeCategories
        if (existing?.category_id && !activeCategories.some((c) => c.id === existing.category_id)) {
          const { data: currentCat } = await supabase
            .from('categories')
            .select('id, name, slug, description, cover_image_url, is_archived, archived_at, created_at, updated_at')
            .eq('id', existing.category_id)
            .maybeSingle()
          if (!active && currentCat) return
          if (currentCat) {
            const cat = currentCat as Category
            availableCategories = [{ ...cat, name: cat.is_archived ? `${cat.name} (archived)` : cat.name }, ...activeCategories]
          }
        }

        setCategories(availableCategories)
        setProduct(existing)
        setValues(existing ? toFormValues(existing) : emptyValues)
        setSlugEdited(Boolean(existing))

        if (existing) {
          const images = await getProductImages(existing.id)
          if (active) setThumbnail(images[0]?.image_url ?? null)
        }
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load product details.'))
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [productId])

  useEffect(() => {
    if (!loading && location.hash === '#media') {
      document.getElementById('media')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [location.hash, loading, productId])

  const refreshThumbnail = async () => {
    if (!productId) return
    const images = await getProductImages(productId)
    setThumbnail(images[0]?.image_url ?? null)
  }

  const setField = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }))
  }


  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    const name = values.name.trim()
    const slug = slugify(values.slug.trim())

    if (!name) return setError('Product name is required.')
    if (!slug || !isValidSlug(slug)) {
      return setError('Use a URL-safe slug (lowercase letters, numbers and hyphens).')
    }
    if (!values.category_id) return setError('Select a category.')
    if (!categories.some((c) => c.id === values.category_id)) {
      return setError('The selected category is not active. Choose an active category.')
    }

    const duplicate = await supabase
      .from('products')
      .select('id')
      .eq('slug', slug)
      .neq('id', productId ?? '00000000-0000-0000-0000-000000000000')
      .maybeSingle()
    if (duplicate.error) return setError(getErrorMessage(duplicate.error))
    if (duplicate.data) return setError('Another product already uses this slug.')

    // Only fields managed by this admin form are written. Existing record fields
    // (description/material/production/sizing/price data, etc.) are preserved.
    const payload = {
      name,
      slug,
      category_id: values.category_id,
      featured: values.featured,
      popular: values.popular,
    }

    setSaving(true)
    try {
      if (productId) {
        const { error: updateError } = await supabase
          .from('products')
          .update(payload)
          .eq('id', productId)
        if (updateError) throw updateError
        toast.success('Product saved.')
        const updated = await getProductById(productId)
        setProduct(updated)
      } else {
        const { data, error: insertError } = await supabase
          .from('products')
          .insert({ id: crypto.randomUUID(), ...payload })
          .select('id')
          .single()
        if (insertError) throw insertError
        toast.success('Product created. You can now add product images.')
        navigate(`/products/${data.id}/edit#media`, { replace: true })
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save product.'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="mfh-card p-8 text-center text-sm text-muted">Loading product form…</div>
  }

  if (productId && !product && error) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" icon={<ArrowLeft className="size-4" />} onClick={() => navigate('/products')}>
          Back to products
        </Button>
        <div role="alert" className="mfh-card border-danger/25 bg-danger-bg p-5 text-sm text-danger">{error}</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          icon={<ArrowLeft className="size-4" />}
          onClick={() => navigate('/products')}
        >
          Back to products
        </Button>
        {product && (
          <div className="flex flex-wrap items-center gap-2">
            {product.is_archived && <Badge tone="warning">Archived</Badge>}
            {product.archived_by_category_id && <Badge tone="neutral">Archive trigger</Badge>}
            <span className="text-xs text-muted">Created {formatDate(product.created_at)}</span>
          </div>
        )}
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        {error && (
          <div role="alert" className="rounded-sm border border-danger/25 bg-danger-bg px-4 py-3 text-sm text-danger">
            {error}
          </div>
        )}

        <section className="mfh-card p-5 sm:p-6">
          <h2 className="mfh-subheading">Product details</h2>
          <p className="mt-1 text-xs text-muted">
            Add the product name, choose its category, and set where it should appear on the storefront.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <FormField label="Product name" htmlFor="product-name" required>
              <input
                id="product-name"
                className="mfh-input"
                value={values.name}
                onChange={(e) => {
                  setField('name', e.target.value)
                  if (!slugEdited) setField('slug', slugify(e.target.value))
                }}
                placeholder="e.g. tailored linen suit"
                maxLength={180}
              />
            </FormField>

            <FormField
              label="Slug"
              htmlFor="product-slug"
              required
              hint="URL-safe identifier used internally. Auto-generated from the name."
            >
              <input
                id="product-slug"
                className="mfh-input font-mono text-xs"
                value={values.slug}
                onChange={(e) => {
                  setField('slug', sanitizeSlugInput(e.target.value))
                  setSlugEdited(true)
                }}
                placeholder="tailored-linen-suit"
              />
            </FormField>

            <div className="sm:col-span-2">
              <FormField label="Category" htmlFor="product-category" required hint="Choose an active category.">
                <select
                  id="product-category"
                  className="mfh-input"
                  value={values.category_id}
                  onChange={(e) => setField('category_id', e.target.value)}
                >
                  <option value="">Select a category…</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
          </div>
        </section>

        <section className="mfh-card p-5 sm:p-6">
          <h2 className="mfh-subheading">Storefront placement</h2>
          <p className="mt-1 text-xs text-muted">
            Control where this product appears. It is always part of the general catalogue; use these options for extra storefront sections.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <ToggleField
              label="Featured products"
              description="Show this product in the Featured Products section."
              checked={values.featured}
              onChange={(checked) => setField('featured', checked)}
            />
            <ToggleField
              label="New arrivals"
              description="Show this product in the New Arrivals section."
              checked={values.popular}
              onChange={(checked) => setField('popular', checked)}
            />
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button variant="secondary" onClick={() => navigate('/products')} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving} icon={saving ? undefined : <Save className="size-4" />}>
            {saving ? 'Saving…' : productId ? 'Save changes' : 'Create product'}
          </Button>
        </div>
      </form>

      {productId && (
        <section id="media" className="mfh-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div>
              <h2 className="mfh-subheading">Product images</h2>
              <p className="mt-1 text-xs text-muted">
                Upload multiple images, set alt text, reorder, replace or remove them. The first
                image is the primary product image.
              </p>
            </div>
            {thumbnail && (
              <ImageFrame
                src={thumbnail}
                alt={product?.name ?? ''}
                className="h-14 w-14 rounded-sm border border-line"
              />
            )}
          </div>
          <div className="mt-5">
            <ProductImageManager
              productId={productId}
              productName={values.name}
              onChanged={() => void refreshThumbnail()}
            />
          </div>
        </section>
      )}
    </div>
  )
}
