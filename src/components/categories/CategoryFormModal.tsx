import { useEffect, useState, type FormEvent } from 'react'
import { ImagePlus, Loader2, Trash2, X } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { FormField } from '../ui/FormField'
import { ImageFrame } from '../ui/ImageFrame'
import { supabase } from '../../lib/supabase'
import { getErrorMessage } from '../../lib/errors'
import { isValidSlug, sanitizeSlugInput, slugify } from '../../lib/slug'
import {
  deleteStorageObjectIfUnreferenced,
  uploadImage,
  validateImageFile,
} from '../../lib/storage'
import { useToastStore } from '../../store/toastStore'
import type { Category } from '../../lib/types'

export function CategoryFormModal({
  open,
  onClose,
  category,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  category: Category | null
  onSaved: () => void
}) {
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugEdited, setSlugEdited] = useState(false)
  const [description, setDescription] = useState('')
  const [coverUrl, setCoverUrl] = useState<string | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [removeCover, setRemoveCover] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toast = useToastStore()

  useEffect(() => {
    if (!open) return
    setName(category?.name ?? '')
    setSlug(category?.slug ?? '')
    setSlugEdited(Boolean(category))
    setDescription(category?.description ?? '')
    setCoverUrl(category?.cover_image_url ?? null)
    setPendingFile(null)
    setPreviewUrl(null)
    setRemoveCover(false)
    setError(null)
  }, [open, category])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const handleFile = (file: File | undefined) => {
    if (!file) return
    setError(null)
    const validation = validateImageFile(file)
    if (validation) {
      setError(validation)
      return
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPendingFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setRemoveCover(false)
  }

  const handleSave = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    const trimmedName = name.trim()
    const cleanSlug = slugify(slug.trim())
    if (!trimmedName) return setError('Category name is required.')
    if (!cleanSlug || !isValidSlug(cleanSlug)) {
      return setError('Use a URL-safe slug (lowercase letters, numbers and hyphens).')
    }

    const duplicate = await supabase
      .from('categories')
      .select('id')
      .eq('slug', cleanSlug)
      .neq('id', category?.id ?? '00000000-0000-0000-0000-000000000000')
      .maybeSingle()
    if (duplicate.error) return setError(getErrorMessage(duplicate.error))
    if (duplicate.data) return setError('Another category already uses this slug.')

    setSaving(true)
    let uploadedUrl: string | null = null
    try {
      if (pendingFile) {
        const uploaded = await uploadImage(
          pendingFile,
          `categories/${category?.id ?? 'draft'}`,
        )
        uploadedUrl = uploaded.url
      }

      const payload = {
        name: trimmedName,
        slug: cleanSlug,
        description: description.trim(),
        cover_image_url: removeCover ? null : uploadedUrl ?? coverUrl,
      }

      const result = category
        ? await supabase.from('categories').update(payload).eq('id', category.id).select('id').single()
        : await supabase
            .from('categories')
            .insert({ id: crypto.randomUUID(), ...payload })
            .select('id')
            .single()

      if (result.error) throw result.error

      if (uploadedUrl && category?.cover_image_url && uploadedUrl !== category.cover_image_url) {
        await deleteStorageObjectIfUnreferenced(category.cover_image_url).catch(() => undefined)
      }
      if (removeCover && category?.cover_image_url) {
        await deleteStorageObjectIfUnreferenced(category.cover_image_url).catch(() => undefined)
      }

      toast.success(category ? 'Category updated.' : 'Category created.')
      onSaved()
      onClose()
    } catch (err) {
      if (uploadedUrl) await deleteStorageObjectIfUnreferenced(uploadedUrl).catch(() => undefined)
      setError(getErrorMessage(err, 'Could not save category.'))
    } finally {
      setSaving(false)
    }
  }

  const displayedImage = previewUrl ?? (removeCover ? null : coverUrl)

  return (
    <Modal
      open={open}
      onClose={saving ? () => {} : onClose}
      title={category ? 'Edit category' : 'New category'}
      subtitle="Categories are independent; subcategories are not used."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" loading={saving}>
            {saving ? 'Saving…' : category ? 'Save changes' : 'Create category'}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={(e) => void handleSave(e)} className="space-y-5">
        {error && (
          <div role="alert" className="rounded-sm border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-sm text-danger">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Name" htmlFor="category-name" required>
            <input
              id="category-name"
              className="mfh-input"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                if (!slugEdited) setSlug(slugify(e.target.value))
              }}
              placeholder="e.g. Traditional Wear"
              maxLength={120}
              disabled={saving}
            />
          </FormField>
          <FormField
            label="Slug"
            htmlFor="category-slug"
            required
            hint="Used in URLs. Auto-generated from the name."
          >
            <input
              id="category-slug"
              className="mfh-input font-mono text-xs"
              value={slug}
              onChange={(e) => {
                setSlug(sanitizeSlugInput(e.target.value))
                setSlugEdited(true)
              }}
              placeholder="traditional-wear"
              disabled={saving}
            />
          </FormField>
        </div>

        <FormField label="Description" htmlFor="category-description">
          <textarea
            id="category-description"
            className="mfh-input min-h-[96px] resize-y"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe this category for administrators and storefront presentation."
            disabled={saving}
          />
        </FormField>

        <div>
          <span className="mfh-label">Cover image</span>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <ImageFrame
              src={displayedImage}
              alt={name ? `${name} cover` : 'Category cover preview'}
              className="size-28 shrink-0 rounded-sm border border-line"
            />
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-line-strong bg-white px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-gold/50">
                {saving ? <Loader2 className="size-4 animate-spin text-gold" /> : <ImagePlus className="size-4 text-gold" />}
                {displayedImage ? 'Replace image' : 'Upload image'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                  className="sr-only"
                  disabled={saving}
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
              </label>
              {displayedImage && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Trash2 className="size-3.5" />}
                  disabled={saving}
                  onClick={() => {
                    if (previewUrl) URL.revokeObjectURL(previewUrl)
                    setPendingFile(null)
                    setPreviewUrl(null)
                    setCoverUrl(null)
                    setRemoveCover(true)
                  }}
                >
                  Remove
                </Button>
              )}
              {pendingFile && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<X className="size-3.5" />}
                  disabled={saving}
                  onClick={() => {
                    URL.revokeObjectURL(previewUrl!)
                    setPendingFile(null)
                    setPreviewUrl(null)
                  }}
                >
                  Discard upload
                </Button>
              )}
            </div>
            <p className="text-xs text-muted sm:w-full">
              JPG, PNG, WebP, AVIF or GIF up to 10 MB. Stored in{' '}
              <code className="font-mono text-[11px]">mfh-store-images</code>.
            </p>
          </div>
        </div>
      </form>
    </Modal>
  )
}
