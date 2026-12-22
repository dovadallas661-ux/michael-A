import { supabase } from './supabase'

export const STORAGE_BUCKET = 'mfh-store-images'
const MAX_FILE_SIZE = 10 * 1024 * 1024
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']

export type UploadedImage = {
  url: string
  path: string
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return `${file.name}: unsupported file type. Use JPG, PNG, WebP, AVIF, or GIF.`
  }
  if (file.size > MAX_FILE_SIZE) {
    return `${file.name}: image exceeds the 10 MB limit.`
  }
  return null
}

export function extractStoragePath(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    const marker = `/object/public/${STORAGE_BUCKET}/`
    const index = parsed.pathname.indexOf(marker)
    const rawPath = index >= 0 ? parsed.pathname.slice(index + marker.length) : null
    if (!rawPath) return null
    return decodeURIComponent(rawPath).replace(/^\/+/, '')
  } catch {
    return null
  }
}

export async function uploadImage(file: File, folder: string): Promise<UploadedImage> {
  const validationError = validateImageFile(file)
  if (validationError) throw new Error(validationError)

  const safeName = file.name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(-80) || 'image'
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  const path = `${folder.replace(/^\/+|\/+$/g, '')}/${unique}-${safeName}`

  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
    cacheControl: '3600',
  })
  if (error) throw error

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path)
  if (!data?.publicUrl) throw new Error('Could not determine the public URL for the uploaded image.')

  return { url: data.publicUrl, path }
}

/**
 * Removes a storage object only when no database row still references its URL.
 * Shared files are never deleted.
 */
export async function deleteStorageObjectIfUnreferenced(
  url: string | null | undefined,
): Promise<{ deleted: boolean; reason?: string }> {
  const path = extractStoragePath(url)
  if (!path || !url) return { deleted: false, reason: 'No managed storage path found.' }

  const [categories, productImages, settings] = await Promise.all([
    supabase.from('categories').select('id', { count: 'exact', head: true }).eq('cover_image_url', url),
    supabase.from('product_images').select('id', { count: 'exact', head: true }).eq('image_url', url),
    supabase.from('store_settings').select('id', { count: 'exact', head: true }).eq('logo_url', url),
  ])

  if (categories.error || productImages.error || settings.error) {
    return {
      deleted: false,
      reason: 'Could not verify whether the file is still referenced elsewhere.',
    }
  }

  if ((categories.count ?? 0) > 0 || (productImages.count ?? 0) > 0 || (settings.count ?? 0) > 0) {
    return { deleted: false, reason: 'File is still referenced and was kept.' }
  }

  const { error } = await supabase.storage.from(STORAGE_BUCKET).remove([path])
  if (error) return { deleted: false, reason: error.message }

  return { deleted: true }
}
