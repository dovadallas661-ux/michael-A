export type PricingType = 'fixed' | 'negotiable'
export type AnnouncementPlacement = 'top' | 'bottom'

export type CustomisationOption = {
  id: string
  label: string
  choices: string[]
}

export type Category = {
  id: string
  name: string
  slug: string
  description: string
  cover_image_url: string | null
  is_archived: boolean
  archived_at: string | null
  created_at: string
  updated_at: string
}

export type Product = {
  id: string
  name: string
  slug: string
  category_id: string
  summary: string
  description: string
  price: number | null
  pricing_type: PricingType
  fabrics: string[]
  colours: string[]
  customisation: CustomisationOption[]
  production: string
  sizing: string
  featured: boolean
  popular: boolean
  is_archived: boolean
  archived_at: string | null
  archived_by_category_id: string | null
  created_at: string
  updated_at: string
}

export type ProductWithCategory = Product & {
  category: { name: string } | null
}

export type ProductImage = {
  id: string
  product_id: string
  image_url: string
  alt_text: string | null
  sort_order: number
  created_at: string
}

export type SocialLinks = {
  instagram?: string
  facebook?: string
  tiktok?: string
  whatsapp?: string
  other?: string
  [key: string]: string | undefined
}

export type AppearanceSettings = {
  theme?: 'light' | 'dark'
  [key: string]: unknown
}

export type StoreSettings = {
  id: number
  business_name: string
  logo_url: string | null
  description: string
  email: string
  phone: string
  social_links: SocialLinks
  appearance: AppearanceSettings
  updated_at: string
}

export type Announcement = {
  id: string
  message: string
  placement: AnnouncementPlacement
  sort_order: number
  is_enabled: boolean
  created_at: string
  updated_at: string
}

export type AdminUser = {
  user_id: string
  created_at: string
}

export type ProductFormValues = {
  name: string
  slug: string
  category_id: string
  summary: string
  description: string
  price: string
  pricing_type: PricingType
  fabrics: string
  colours: string
  customisation: CustomisationOption[]
  production: string
  sizing: string
  featured: boolean
  popular: boolean
}
