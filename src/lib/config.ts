const rawStorefrontUrl = import.meta.env.VITE_STOREFRONT_URL?.trim()

export const STOREFRONT_URL: string | null = rawStorefrontUrl
  ? /^https?:\/\//i.test(rawStorefrontUrl)
    ? rawStorefrontUrl
    : `https://${rawStorefrontUrl}`
  : null
