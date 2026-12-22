import { supabase } from './supabase'
import type {
  Announcement,
  Category,
  ProductImage,
  ProductWithCategory,
  StoreSettings,
} from './types'

export const PRODUCT_SELECT =
  'id, name, slug, category_id, summary, description, price, pricing_type, fabrics, colours, customisation, production, sizing, featured, popular, is_archived, archived_at, archived_by_category_id, created_at, updated_at, category:categories!products_category_id_fkey(name)'

const CATEGORY_SELECT =
  'id, name, slug, description, cover_image_url, is_archived, archived_at, created_at, updated_at'

function escapeOrValue(value: string): string {
  return value.replace(/[%,()\\]/g, (char) => `\\${char}`)
}

export async function getCategories(options?: { archived?: boolean }): Promise<Category[]> {
  let query = supabase.from('categories').select(CATEGORY_SELECT).order('name')
  if (options?.archived === true) query = query.eq('is_archived', true)
  if (options?.archived === false) query = query.eq('is_archived', false)

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Category[]
}

export type ProductFilters = {
  archived?: boolean
  categoryId?: string
  featured?: boolean
  popular?: boolean
  search?: string
  archivedByCategoryId?: string
  orderBy?: 'created_at' | 'name' | 'price'
  ascending?: boolean
}

export async function getProducts(filters: ProductFilters = {}): Promise<ProductWithCategory[]> {
  let query = supabase.from('products').select(PRODUCT_SELECT)

  if (filters.archived !== undefined) query = query.eq('is_archived', filters.archived)
  if (filters.categoryId) query = query.eq('category_id', filters.categoryId)
  if (filters.featured !== undefined) query = query.eq('featured', filters.featured)
  if (filters.popular !== undefined) query = query.eq('popular', filters.popular)
  if (filters.archivedByCategoryId) {
    query = query.eq('archived_by_category_id', filters.archivedByCategoryId)
  }
  if (filters.search?.trim()) {
    const term = escapeOrValue(filters.search.trim())
    query = query.or(`name.ilike.%${term}%,slug.ilike.%${term}%,summary.ilike.%${term}%`)
  }

  const column = filters.orderBy ?? 'created_at'
  query = query.order(column, { ascending: filters.ascending ?? false })

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as ProductWithCategory[]
}

export async function getProductById(id: string): Promise<ProductWithCategory | null> {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return (data as unknown as ProductWithCategory) ?? null
}

export async function getProductImages(productId: string): Promise<ProductImage[]> {
  const { data, error } = await supabase
    .from('product_images')
    .select('id, product_id, image_url, alt_text, sort_order, created_at')
    .eq('product_id', productId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as ProductImage[]
}

export async function getAllProductImages(): Promise<ProductImage[]> {
  const { data, error } = await supabase
    .from('product_images')
    .select('id, product_id, image_url, alt_text, sort_order, created_at')
    .order('sort_order', { ascending: true })
  if (error) throw error
  return (data ?? []) as ProductImage[]
}

export async function getStoreSettings(): Promise<StoreSettings | null> {
  const { data, error } = await supabase
    .from('store_settings')
    .select('*')
    .order('id')
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return (data as StoreSettings | null) ?? null
}

export async function getAnnouncements(): Promise<Announcement[]> {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []) as Announcement[]
}

export type DashboardProduct = ProductWithCategory & {
  primary_image_url: string | null
}

export type DashboardData = {
  activeProducts: number
  activeCategories: number
  archivedProducts: number
  archivedCategories: number
  featuredProducts: number
  recentProducts: DashboardProduct[]
}

export async function getDashboardData(): Promise<DashboardData> {
  const [activeProducts, activeCategories, archivedProducts, archivedCategories, featuredProducts, recent] =
    await Promise.all([
      supabase.from('products').select('id', { count: 'exact', head: true }).eq('is_archived', false),
      supabase
        .from('categories')
        .select('id', { count: 'exact', head: true })
        .eq('is_archived', false),
      supabase.from('products').select('id', { count: 'exact', head: true }).eq('is_archived', true),
      supabase
        .from('categories')
        .select('id', { count: 'exact', head: true })
        .eq('is_archived', true),
      supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('is_archived', false)
        .eq('featured', true),
      supabase
        .from('products')
        .select(PRODUCT_SELECT)
        .eq('is_archived', false)
        .order('created_at', { ascending: false })
        .limit(6),
    ])

  const errors = [activeProducts, activeCategories, archivedProducts, archivedCategories, featuredProducts, recent]
    .map((r) => r.error)
    .filter(Boolean)
  if (errors.length) throw errors[0]

  const recentProducts = (recent.data ?? []) as unknown as ProductWithCategory[]
  const imageMap = new Map<string, string>()

  if (recentProducts.length > 0) {
    const images = await supabase
      .from('product_images')
      .select('product_id, image_url')
      .in(
        'product_id',
        recentProducts.map((p) => p.id),
      )
      .order('sort_order', { ascending: true })
    if (images.error) throw images.error
    for (const image of images.data ?? []) {
      if (!imageMap.has(image.product_id)) imageMap.set(image.product_id, image.image_url)
    }
  }

  return {
    activeProducts: activeProducts.count ?? 0,
    activeCategories: activeCategories.count ?? 0,
    archivedProducts: archivedProducts.count ?? 0,
    archivedCategories: archivedCategories.count ?? 0,
    featuredProducts: featuredProducts.count ?? 0,
    recentProducts: recentProducts.map((product) => ({
      ...product,
      primary_image_url: imageMap.get(product.id) ?? null,
    })),
  }
}
