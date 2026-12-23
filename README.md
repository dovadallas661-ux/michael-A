# Michael Fashion Hub — Administration

Independent React + TypeScript admin application for Michael Fashion Hub. It connects directly to the same Supabase project as the customer storefront (database, Auth and Storage) and has no custom backend server.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · React Router · Zustand · Supabase JS · Lucide React

## Local setup

```sh
npm install
cp .env.example .env.local
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local
npm run dev
```

Environment variables (read from `.env.local`):

- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — public anon / publishable key (never a service-role key)
- `VITE_STOREFRONT_URL` — optional URL of the deployed customer storefront; enables the "Storefront" shortcut

## Scripts

```sh
npm run dev      # development server
npm run build    # TypeScript check + production build to dist/
npm run preview  # preview production build
npm run lint     # Oxlint
```

## Security model

- Sign in uses Supabase Auth email/password.
- A valid Auth session is not enough: access requires a row in `admin_users` matching `auth.uid()` (`user_id`).
- All reads and writes respect the existing Supabase Row Level Security policies.
- No service-role keys, database passwords or private credentials exist in this frontend.

## Supabase tables and storage used

- `admin_users` — administrator authorisation
- `categories` — independent categories and cover image URLs
- `products` — catalogue entries (single active category per product). The admin form edits name, category and storefront placement flags; existing product record fields are preserved for compatibility.
- `product_images` — image URLs, alt text and display order
- `store_settings` — business details, social links, logo and appearance
- `announcements` — top/bottom storefront messages
- Storage bucket `mfh-store-images` — category covers, product photos and business logo

Existing database trigger behaviour is preserved: archiving a category automatically archives its active products and records `archived_by_category_id`; reassigning an archived product clears `archived_by_category_id` while leaving the product archived; restoring a category does not restore its products.

## Independent deployment (Vercel)

1. Import this repository/directory as a **separate** Vercel project (do not use the customer storefront project).
2. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`.
3. Add environment variables in Vercel → Settings → Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_STOREFRONT_URL` (optional)
4. Deploy. Vercel's Vite preset serves `index.html` for client-side routes automatically.
5. Open the deployed URL and sign in with the authorised administrator account.

### Netlify alternative

Build command `npm run build`, publish directory `dist`, and set the same `VITE_*` environment variables. Add a redirect rule `/* /index.html 200` in `public/_redirects` if deep links need SPA fallback.

## Project layout

- `src/lib` — Supabase client, types, data access, actions, storage helpers, error formatting
- `src/store` — Zustand auth and notification stores
- `src/components` — UI kit, layout, auth guard, category/product/form/media/settings modules
- `src/pages` — Login, Dashboard, Products, Product form, Categories, Product Media, Archive, Settings & Announcements, Help
