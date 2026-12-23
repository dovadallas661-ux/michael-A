import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  GripVertical,
  ImagePlus,
  Loader2,
  RefreshCw,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { Button } from '../ui/Button'
import { ImageFrame } from '../ui/ImageFrame'
import { getProductImages } from '../../lib/data'
import { getErrorMessage } from '../../lib/errors'
import {
  deleteStorageObjectIfUnreferenced,
  uploadImage,
  validateImageFile,
} from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { useToastStore } from '../../store/toastStore'
import { formatBytes } from '../../lib/format'
import type { ProductImage } from '../../lib/types'

type StagedFile = {
  id: string
  file: File
  previewUrl: string
  altText: string
}

export function ProductImageManager({
  productId,
  productName,
  onChanged,
}: {
  productId: string
  productName: string
  onChanged?: () => void
}) {
  const [images, setImages] = useState<ProductImage[]>([])
  const [loading, setLoading] = useState(true)
  const [staged, setStaged] = useState<StagedFile[]>([])
  const [uploading, setUploading] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [reordering, setReordering] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [altDrafts, setAltDrafts] = useState<Record<string, string>>({})
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const replaceInputs = useRef<Record<string, HTMLInputElement | null>>({})
  const stagedRef = useRef<StagedFile[]>([])
  const toast = useToastStore()

  const updateStaged = (updater: (prev: StagedFile[]) => StagedFile[]) => {
    setStaged((prev) => {
      const next = updater(prev)
      stagedRef.current = next
      return next
    })
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getProductImages(productId)
      setImages(data)
      setAltDrafts(Object.fromEntries(data.map((img) => [img.id, img.alt_text ?? ''])))
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load product images.'))
    } finally {
      setLoading(false)
    }
  }, [productId])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    return () => {
      stagedRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl))
    }
  }, [])

  const addFiles = (files: FileList | File[]) => {
    setError(null)
    const valid: StagedFile[] = []
    const issues: string[] = []

    for (const file of Array.from(files)) {
      const validation = validateImageFile(file)
      if (validation) {
        issues.push(validation)
        continue
      }
      valid.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        altText: productName || '',
      })
    }

    if (issues.length) setError(issues.join(' '))
    if (valid.length) updateStaged((prev) => [...prev, ...valid])
  }

  const handleDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragOver(false)
    if (event.dataTransfer.files.length) addFiles(event.dataTransfer.files)
  }

  const removeStaged = (id: string) => {
    updateStaged((prev) => {
      const target = prev.find((item) => item.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((item) => item.id !== id)
    })
  }

  const uploadStaged = async () => {
    if (!staged.length || uploading) return
    setUploading(true)
    setError(null)
    let nextOrder = images.length
    let uploaded = 0

    try {
      for (const item of staged) {
        const result = await uploadImage(item.file, `products/${productId}`)
        const { error: insertError } = await supabase.from('product_images').insert({
          id: crypto.randomUUID(),
          product_id: productId,
          image_url: result.url,
          alt_text: item.altText.trim() || productName || null,
          sort_order: nextOrder++,
        })
        if (insertError) {
          await deleteStorageObjectIfUnreferenced(result.url).catch(() => undefined)
          throw insertError
        }
        uploaded++
      }
      stagedRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl))
      updateStaged(() => [])
      toast.success(`${uploaded} image${uploaded === 1 ? '' : 's'} uploaded.`)
      await load()
      onChanged?.()
    } catch (err) {
      setError(getErrorMessage(err, 'Image upload failed.'))
      if (uploaded > 0) await load()
    } finally {
      setUploading(false)
    }
  }

  const saveAlt = async (image: ProductImage) => {
    const nextAlt = (altDrafts[image.id] ?? '').trim()
    if (nextAlt === (image.alt_text ?? '')) return
    setBusyId(image.id)
    try {
      const { error: updateError } = await supabase
        .from('product_images')
        .update({ alt_text: nextAlt || null })
        .eq('id', image.id)
      if (updateError) throw updateError
      toast.success('Alt text saved.')
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save alt text.'))
    } finally {
      setBusyId(null)
    }
  }

  const applyOrder = async (reordered: ProductImage[]) => {
    if (reordering) return
    setReordering(true)
    setImages(reordered)
    setError(null)
    try {
      // Sequential updates avoid transient conflicts if sort_order is constrained.
      for (const [index, image] of reordered.entries()) {
        const { error: updateError } = await supabase
          .from('product_images')
          .update({ sort_order: index })
          .eq('id', image.id)
        if (updateError) throw updateError
      }
      toast.success('Image order saved. First image is the primary image.')
      await load()
      onChanged?.()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not reorder images.'))
      await load()
    } finally {
      setReordering(false)
    }
  }

  const move = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= images.length) return
    const next = [...images]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    void applyOrder(next)
  }

  const handleDragStart = (event: DragEvent, index: number) => {
    setDragIndex(index)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }

  const handleDragDrop = (event: DragEvent, target: number) => {
    event.preventDefault()
    if (dragIndex === null || dragIndex === target) return
    const next = [...images]
    const [moved] = next.splice(dragIndex, 1)
    next.splice(target, 0, moved)
    setDragIndex(null)
    void applyOrder(next)
  }

  const replaceImage = async (image: ProductImage, file: File | undefined) => {
    if (!file) return
    setBusyId(image.id)
    setError(null)
    let newUrl: string | null = null
    try {
      const validation = validateImageFile(file)
      if (validation) throw new Error(validation)
      const uploaded = await uploadImage(file, `products/${productId}`)
      newUrl = uploaded.url
      const { error: updateError } = await supabase
        .from('product_images')
        .update({ image_url: newUrl })
        .eq('id', image.id)
      if (updateError) throw updateError

      await deleteStorageObjectIfUnreferenced(image.image_url).catch(() => undefined)
      toast.success('Image replaced.')
      await load()
      onChanged?.()
    } catch (err) {
      if (newUrl) await deleteStorageObjectIfUnreferenced(newUrl).catch(() => undefined)
      setError(getErrorMessage(err, 'Could not replace image.'))
    } finally {
      setBusyId(null)
      if (replaceInputs.current[image.id]) replaceInputs.current[image.id]!.value = ''
    }
  }

  const removeImage = async (image: ProductImage) => {
    setBusyId(image.id)
    setError(null)
    try {
      const { error: deleteError } = await supabase
        .from('product_images')
        .delete()
        .eq('id', image.id)
      if (deleteError) throw deleteError
      await deleteStorageObjectIfUnreferenced(image.image_url).catch(() => undefined)
      toast.success('Image removed.')
      await load()
      onChanged?.()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not remove image.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div role="alert" className="rounded-sm border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-sm text-danger">
          {error}
        </div>
      )}

      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`rounded-sm border border-dashed p-5 text-center transition ${dragOver ? 'border-gold bg-gold-light/40' : 'border-line-strong bg-ivory/50'}`}
      >
        <ImagePlus className="mx-auto size-7 text-gold" />
        <p className="mt-2 text-sm font-semibold text-ink">Add product images</p>
        <p className="mt-1 text-xs text-muted">
          Drop images here or choose files. Preview and edit alt text before uploading.
        </p>
        <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-sm border border-line-strong bg-white px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-gold/50">
          Choose images
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
            className="sr-only"
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              if (e.target.files) addFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
      </div>

      {staged.length > 0 && (
        <div className="rounded-sm border border-gold/30 bg-gold-light/20 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-ink">
                Ready to upload ({staged.length})
              </h4>
              <p className="text-xs text-muted">Set alt text, then save to storage.</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  stagedRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl))
                  updateStaged(() => [])
                }}
                disabled={uploading}
              >
                Clear
              </Button>
              <Button
                size="sm"
                loading={uploading}
                icon={uploading ? undefined : <ImagePlus className="size-3.5" />}
                onClick={() => void uploadStaged()}
              >
                {uploading ? 'Uploading…' : `Upload ${staged.length} image${staged.length === 1 ? '' : 's'}`}
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {staged.map((item) => (
              <div key={item.id} className="rounded-sm border border-line bg-white p-2.5">
                <div className="relative">
                  <img
                    src={item.previewUrl}
                    alt="Upload preview"
                    className="h-32 w-full rounded-sm object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeStaged(item.id)}
                    aria-label="Remove staged image"
                    className="absolute right-1.5 top-1.5 rounded-full bg-white/95 p-1 text-ink shadow-sm hover:text-danger"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
                <p className="mt-2 truncate text-[11px] text-muted">
                  {item.file.name} · {formatBytes(item.file.size)}
                </p>
                <input
                  className="mfh-input mt-1.5 py-1.5 text-xs"
                  value={item.altText}
                  onChange={(e) =>
                    updateStaged((prev) =>
                      prev.map((s) => (s.id === item.id ? { ...s, altText: e.target.value } : s)),
                    )
                  }
                  placeholder="Alt text"
                  aria-label={`Alt text for ${item.file.name}`}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-6 text-sm text-muted">
          <Loader2 className="size-4 animate-spin text-gold" /> Loading images…
        </div>
      ) : images.length === 0 ? (
        <p className="rounded-sm border border-line bg-ivory/50 px-4 py-5 text-center text-xs text-muted">
          No images saved for this product yet. The first uploaded image becomes the primary image.
        </p>
      ) : (
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-ink">
              Saved images ({images.length})
            </h4>
            <p className="text-xs text-muted">
              Drag cards or use arrows to reorder · First image is primary
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((image, index) => (
              <div
                key={image.id}
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDragDrop(e, index)}
                onDragEnd={() => setDragIndex(null)}
                className={`rounded-sm border bg-white p-2.5 transition ${dragIndex === index ? 'opacity-50' : ''} ${index === 0 ? 'border-gold/50' : 'border-line'}`}
              >
                <div className="relative">
                  <ImageFrame
                    src={image.image_url}
                    alt={image.alt_text ?? ''}
                    className="h-36 w-full rounded-sm"
                  />
                  <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-ink shadow-sm">
                    <GripVertical className="size-3 text-muted" /> {index + 1}
                  </span>
                  {index === 0 && (
                    <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[10px] font-semibold text-white">
                      <Star className="size-3" /> Primary
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex items-center gap-1.5">
                  <input
                    className="mfh-input flex-1 py-1.5 text-xs"
                    value={altDrafts[image.id] ?? ''}
                    onChange={(e) =>
                      setAltDrafts((prev) => ({ ...prev, [image.id]: e.target.value }))
                    }
                    onBlur={() => void saveAlt(image)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        void saveAlt(image)
                      }
                    }}
                    placeholder="Alt text"
                    aria-label={`Alt text for image ${index + 1}`}
                    disabled={busyId === image.id}
                  />
                  {(altDrafts[image.id] ?? '') !== (image.alt_text ?? '') && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Save alt text"
                      icon={<Check className="size-3.5 text-success" />}
                      onClick={() => void saveAlt(image)}
                    />
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="px-2"
                    aria-label="Move left"
                    disabled={index === 0 || Boolean(busyId) || reordering}
                    icon={<ArrowLeft className="size-3.5" />}
                    onClick={() => move(index, -1)}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="px-2"
                    aria-label="Move right"
                    disabled={index === images.length - 1 || Boolean(busyId) || reordering}
                    icon={<ArrowRight className="size-3.5" />}
                    onClick={() => move(index, 1)}
                  />
                  {index !== 0 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="px-2 text-[11px]"
                      icon={<Star className="size-3.5" />}
                      disabled={Boolean(busyId) || reordering}
                      onClick={() => move(index, -index)}
                    >
                      Primary
                    </Button>
                  )}
                  <span className="flex-1" />
                  <input
                    ref={(el) => { replaceInputs.current[image.id] = el }}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                    className="sr-only"
                    onChange={(e) => void replaceImage(image, e.target.files?.[0])}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="px-2"
                    aria-label="Replace image"
                    title="Replace image"
                    disabled={busyId === image.id}
                    icon={<RefreshCw className={`size-3.5 ${busyId === image.id ? 'animate-spin' : ''}`} />}
                    onClick={() => replaceInputs.current[image.id]?.click()}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="px-2 text-danger hover:bg-danger-bg hover:text-danger"
                    aria-label="Remove image"
                    title="Remove image"
                    disabled={busyId === image.id}
                    icon={<Trash2 className="size-3.5" />}
                    onClick={() => void removeImage(image)}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
