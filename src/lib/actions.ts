import { supabase } from './supabase'
import { deleteStorageObjectIfUnreferenced } from './storage'
import { getProductImages } from './data'
import type { Category, ProductWithCategory } from './types'

export type ReferencedProduct = { id: string; name: string; is_archived: boolean }
export type AffectedProduct = ReferencedProduct & { archived_by_category_id: string | null }

export type CategoryDeleteBlockedError = Error & {
  blockedBy: ReferencedProduct[]
}

function blockedError(products: ReferencedProduct[]) {
  const error = new Error(
    `This category is still referenced by ${products.length} product(s). Reassign or permanently delete those products before deleting the category.`,
  ) as CategoryDeleteBlockedError
  error.blockedBy = products
  return error
}

export async function archiveCategory(category: Category): Promise<AffectedProduct[]> {
  const { error } = await supabase
    .from('categories')
    .update({ is_archived: true, archived_at: new Date().toISOString() })
    .eq('id', category.id)
  if (error) throw error

  // The database trigger archives active products and sets archived_by_category_id.
  const { data, error: affectedError } = await supabase
    .from('products')
    .select('id, name, is_archived, archived_by_category_id')
    .eq('archived_by_category_id', category.id)
    .order('name')
  if (affectedError) throw affectedError

  return (data ?? []) as AffectedProduct[]
}

export async function restoreCategory(category: Category): Promise<void> {
  // Restoring a category intentionally does not restore its products.
  const { error } = await supabase
    .from('categories')
    .update({ is_archived: false, archived_at: null })
    .eq('id', category.id)
  if (error) throw error
}

export async function getCategoryProductReferences(
  categoryId: string,
): Promise<ReferencedProduct[]> {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, is_archived')
    .eq('category_id', categoryId)
    .order('name')
  if (error) throw error
  return (data ?? []) as ReferencedProduct[]
}

export async function permanentlyDeleteCategory(category: Category): Promise<void> {
  const references = await getCategoryProductReferences(category.id)
  if (references.length > 0) throw blockedError(references)

  const { error } = await supabase.from('categories').delete().eq('id', category.id)
  if (error) {
    if (error.code === '23503') {
      const blocking = await getCategoryProductReferences(category.id).catch(() => [])
      if (blocking.length) throw blockedError(blocking)
    }
    throw error
  }

  await deleteStorageObjectIfUnreferenced(category.cover_image_url).catch(() => undefined)
}

export async function restoreProduct(product: ProductWithCategory): Promise<void> {
  if (!product.category_id) throw new Error('This product has no assigned category.')

  const { data: category, error: categoryError } = await supabase
    .from('categories')
    .select('id, is_archived')
    .eq('id', product.category_id)
    .maybeSingle()
  if (categoryError) throw categoryError
  if (!category || category.is_archived) {
    throw new Error('Assign this product to an active category before restoring it.')
  }

  const { error } = await supabase
    .from('products')
    .update({ is_archived: false, archived_at: null })
    .eq('id', product.id)
  if (error) throw error
}

/**
 * The database trigger clears archived_by_category_id on reassignment while
 * leaving is_archived untouched, so only category_id is updated here.
 */
export async function reassignArchivedProduct(productId: string, newCategoryId: string): Promise<void> {
  const { error } = await supabase
    .from('products')
    .update({ category_id: newCategoryId })
    .eq('id', productId)
  if (error) throw error
}

export async function permanentlyDeleteProduct(product: ProductWithCategory): Promise<void> {
  const images = await getProductImages(product.id)

  if (images.length > 0) {
    const { error: imagesError } = await supabase
      .from('product_images')
      .delete()
      .eq('product_id', product.id)
    if (imagesError) throw imagesError
  }

  const { error } = await supabase.from('products').delete().eq('id', product.id)
  if (error) throw error

  await Promise.allSettled(
    images.map((image) => deleteStorageObjectIfUnreferenced(image.image_url)),
  )
}
