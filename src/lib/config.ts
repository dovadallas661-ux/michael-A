const DEFAULT_STOREFRONT_URL = 'https://michael-fashion-hub.vercel.app'
const rawStorefrontUrl = import.meta.env.VITE_STOREFRONT_URL?.trim()

export const STOREFRONT_URL: string = rawStorefrontUrl
  ? /^https?:\/\//i.test(rawStorefrontUrl)
    ? rawStorefrontUrl
    : `https://${rawStorefrontUrl}`
  : DEFAULT_STOREFRONT_URL
