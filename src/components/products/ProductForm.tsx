import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react'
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
import type {
  Category,
  CustomisationOption,
  ProductFormValues,
  ProductWithCategory,
} from '../../lib/types'

const emptyValues: ProductFormValues = {
  name: '',
  slug: '',
  category_id: '',
  summary: '',
  description: '',
  price: '',
  pricing_type: 'fixed',
  fabrics: '',
  colours: '',
  customisation: [],
  production: '',
  sizing: '',
  featured: false,
  popular: false,
}

function toFormValues(product: ProductWithCategory): ProductFormValues {
  return {
    name: product.name,
    slug: product.slug,
    category_id: product.category_id,
    summary: product.summary ?? '',
    description: product.description ?? '',
    price: product.price === null ? '' : String(product.price),
    pricing_type: product.pricing_type,
    fabrics: Array.isArray(product.fabrics) ? product.fabrics.join(', ') : '',
    colours: Array.isArray(product.colours) ? product.colours.join(', ') : '',
    customisation: Array.isArray(product.customisation) ? product.customisation : [],
    production: product.production ?? '',
    sizing: product.sizing ?? '',
    featured: product.featured,
    popular: product.popular,
  }
}

function parseList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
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

  const refreshThumbnail = async () => {
    if (!productId) return
    const images = await getProductImages(productId)
    setThumbnail(images[0]?.image_url ?? null)
  }

  const setField = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }))
  }

  const updateCustomisation = (
    index: number,
    patch: Partial<CustomisationOption>,
  ) => {
    setValues((prev) => ({
      ...prev,
      customisation: prev.customisation.map((opt, i) =>
        i === index ? { ...opt, ...patch } : opt,
      ),
    }))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    const name = values.name.trim()
    const slug = slugify(values.slug.trim())
    const summary = values.summary.trim()
    const description = values.description.trim()

    if (!name) return setError('Product name is required.')
    if (!slug || !isValidSlug(slug)) {
      return setError('Use a URL-safe slug (lowercase letters, numbers and hyphens).')
    }
    if (!values.category_id) return setError('Select an active category.')
    if (!summary) return setError('A short summary is required.')
    if (!description) return setError('A full description is required.')
    if (!categories.some((c) => c.id === values.category_id)) {
      return setError('The selected category is not active. Choose an active category.')
    }

    let price: number | null = null
    if (values.price.trim()) {
      const parsed = Number(values.price)
      if (!Number.isFinite(parsed) || parsed < 0) {
        return setError('Price must be a non-negative number.')
      }
      price = Math.round(parsed * 100) / 100
    } else if (values.pricing_type === 'fixed') {
      return setError('Enter a price for fixed pricing, or switch pricing type to negotiable.')
    }

    const duplicate = await supabase
      .from('products')
      .select('id')
      .eq('slug', slug)
      .neq('id', productId ?? '00000000-0000-0000-0000-000000000000')
      .maybeSingle()
    if (duplicate.error) return setError(getErrorMessage(duplicate.error))
    if (duplicate.data) return setError('Another product already uses this slug.')

    const payload = {
      name,
      slug,
      category_id: values.category_id,
      summary,
      description,
      price,
      pricing_type: values.pricing_type,
      fabrics: parseList(values.fabrics),
      colours: parseList(values.colours),
      customisation: values.customisation
        .filter((opt) => opt.label.trim())
        .map((opt) => ({
          id: opt.id.trim() || slugify(opt.label) || crypto.randomUUID().slice(0, 8),
          label: opt.label.trim(),
          choices: opt.choices.map((choice) => choice.trim()).filter(Boolean),
        })),
      production: values.production.trim(),
      sizing: values.sizing.trim(),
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
          .insert(payload)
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
          <h2 className="mfh-subheading">Core details</h2>
          <p className="mt-1 text-xs text-muted">
            These fields are used directly by the customer storefront catalogue.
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
              hint="URL-safe identifier. Auto-generated from the name."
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

            <FormField label="Category" htmlFor="product-category" required hint="Only active categories can be assigned.">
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

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Pricing type" htmlFor="product-pricing-type" required>
                <select
                  id="product-pricing-type"
                  className="mfh-input"
                  value={values.pricing_type}
                  onChange={(e) =>
                    setField('pricing_type', e.target.value as 'fixed' | 'negotiable')
                  }
                >
                  <option value="fixed">Fixed</option>
                  <option value="negotiable">Negotiable</option>
                </select>
              </FormField>
              <FormField
                label="Price (NGN)"
                htmlFor="product-price"
                required={values.pricing_type === 'fixed'}
              >
                <input
                  id="product-price"
                  type="number"
                  min="0"
                  step="0.01"
                  className="mfh-input"
                  value={values.price}
                  onChange={(e) => setField('price', e.target.value)}
                  placeholder={values.pricing_type === 'fixed' ? '0.00' : 'Optional'}
                />
              </FormField>
            </div>
          </div>

          <div className="mt-4 grid gap-4">
            <FormField label="Summary" htmlFor="product-summary" required>
              <input
                id="product-summary"
                className="mfh-input"
                value={values.summary}
                onChange={(e) => setField('summary', e.target.value)}
                placeholder="One-line description shown in product listings"
                maxLength={300}
              />
            </FormField>
            <FormField label="Description" htmlFor="product-description" required>
              <textarea
                id="product-description"
                className="mfh-input min-h-[120px] resize-y"
                value={values.description}
                onChange={(e) => setField('description', e.target.value)}
                placeholder="Full description of the design, cut and occasion"
              />
            </FormField>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <ToggleField
              label="Featured product"
              description="Highlighted in the storefront featured selection."
              checked={values.featured}
              onChange={(checked) => setField('featured', checked)}
            />
            <ToggleField
              label="Popular product"
              description="Marked as a popular choice in the catalogue."
              checked={values.popular}
              onChange={(checked) => setField('popular', checked)}
            />
          </div>
        </section>

        <section className="mfh-card p-5 sm:p-6">
          <h2 className="mfh-subheading">Materials & production</h2>
          <p className="mt-1 text-xs text-muted">
            Separate multiple entries with commas. Leave blank if not applicable.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <FormField label="Fabrics" htmlFor="product-fabrics" hint="e.g. Cotton, Linen, Brocade">
              <input
                id="product-fabrics"
                className="mfh-input"
                value={values.fabrics}
                onChange={(e) => setField('fabrics', e.target.value)}
                placeholder="Cotton, Linen"
              />
            </FormField>
            <FormField label="Colours" htmlFor="product-colours" hint="e.g. Ivory, Black, Gold">
              <input
                id="product-colours"
                className="mfh-input"
                value={values.colours}
                onChange={(e) => setField('colours', e.target.value)}
                placeholder="Ivory, Black"
              />
            </FormField>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <FormField label="Production information" htmlFor="product-production">
              <textarea
                id="product-production"
                className="mfh-input min-h-[88px] resize-y"
                value={values.production}
                onChange={(e) => setField('production', e.target.value)}
                placeholder="Made to order, lead time, care notes"
              />
            </FormField>
            <FormField label="Sizing information" htmlFor="product-sizing">
              <textarea
                id="product-sizing"
                className="mfh-input min-h-[88px] resize-y"
                value={values.sizing}
                onChange={(e) => setField('sizing', e.target.value)}
                placeholder="Available sizes, measurement guidance"
              />
            </FormField>
          </div>

          <div className="mt-5 border-t border-line pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-ink">Customisation options</h3>
                <p className="text-xs text-muted">
                  Define option groups and comma-separated choices.
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="size-3.5" />}
                onClick={() =>
                  setField('customisation', [
                    ...values.customisation,
                    { id: crypto.randomUUID().slice(0, 8), label: '', choices: [] },
                  ])
                }
              >
                Add option
              </Button>
            </div>

            {values.customisation.length > 0 && (
              <div className="mt-4 space-y-3">
                {values.customisation.map((option, index) => (
                  <div
                    key={option.id}
                    className="grid gap-3 rounded-sm border border-line bg-ivory/50 p-3 sm:grid-cols-[1fr_1.5fr_auto]"
                  >
                    <input
                      className="mfh-input"
                      value={option.label}
                      onChange={(e) => updateCustomisation(index, { label: e.target.value })}
                      placeholder="Option label (e.g. Sleeve style)"
                      aria-label={`Customisation option ${index + 1} label`}
                    />
                    <input
                      className="mfh-input"
                      value={option.choices.join(', ')}
                      onChange={(e) =>
                        updateCustomisation(index, { choices: parseList(e.target.value) })
                      }
                      placeholder="Choices, separated by commas"
                      aria-label={`Customisation option ${index + 1} choices`}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove customisation option ${index + 1}`}
                      icon={<Trash2 className="size-4 text-danger" />}
                      onClick={() =>
                        setValues((prev) => ({
                          ...prev,
                          customisation: prev.customisation.filter((_, i) => i !== index),
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            )}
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
