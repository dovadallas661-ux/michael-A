import { useEffect, useState } from 'react'
import { Archive, BookOpen, Images, Info, Settings, ShieldCheck, Tags } from 'lucide-react'
import { getStoreSettings } from '../lib/data'
import { STOREFRONT_URL } from '../lib/config'
import { PageHeader } from '../components/ui/States'
import type { StoreSettings } from '../lib/types'

const guides = [
  {
    icon: Tags,
    title: 'Categories',
    body: 'Categories are independent (no subcategories). Give each a name, slug, description and cover image. Archiving a category automatically archives its active products through the existing database trigger; restoring the category does not restore its products.',
  },
  {
    icon: BookOpen,
    title: 'Products',
    body: 'Every product belongs to exactly one active category. Set pricing (fixed or negotiable), summary, description, fabrics, colours, customisation groups, production and sizing details. Featured and popular flags can be toggled directly from the product list.',
  },
  {
    icon: Images,
    title: 'Product media',
    body: 'Upload multiple images, preview them with alt text before saving, drag or use arrows to reorder, replace individual files, and set the first image as primary. Files are stored in the mfh-store-images Supabase Storage bucket.',
  },
  {
    icon: Archive,
    title: 'Archive & permanent deletion',
    body: 'Restoring an individual product requires an active category. Reassigning an archived product clears its archived-by-category link while keeping it archived. Permanent deletion always requires explicit confirmation and cleans up unused image files.',
  },
  {
    icon: Settings,
    title: 'Settings & announcements',
    body: 'Manage business details, logo, social links, appearance theme, and top/bottom storefront announcements with independent enable/disable controls and display order.',
  },
]

export function HelpPage() {
  const [settings, setSettings] = useState<StoreSettings | null>(null)

  useEffect(() => {
    void getStoreSettings().then(setSettings).catch(() => undefined)
  }, [])

  return (
    <>
      <PageHeader
        eyebrow="Administration guide"
        title="Help & system notes"
        description="How the admin workspace connects to the live Michael Fashion Hub storefront and Supabase project."
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <section className="mfh-card p-5 sm:p-6">
            <h2 className="mfh-subheading">Working with the catalogue</h2>
            <div className="mt-5 divide-y divide-line">
              {guides.map(({ icon: Icon, title, body }) => (
                <div key={title} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-sm border border-gold/30 bg-gold-light text-gold">
                    <Icon className="size-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-ink">{title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="mfh-card p-5 sm:p-6">
            <h2 className="mfh-subheading">Modules not yet configured</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              The Supabase project currently contains only the catalogue, settings, announcements
              and administrator authorisation tables. There is no orders, customers or messaging
              data source, so Orders, Customers and Messages are disabled in the navigation rather
              than showing empty or fabricated records.
            </p>
            <p className="mt-3 text-xs text-muted">
              When those tables and policies are added to Supabase, they can be connected to this
              admin application without changing the existing catalogue structure.
            </p>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="mfh-card p-5">
            <div className="flex items-center gap-2 text-gold">
              <ShieldCheck className="size-4" />
              <h2 className="text-sm font-semibold text-ink">Access & data</h2>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-muted">
              <li>• Authentication uses Supabase email/password.</li>
              <li>• Access requires a matching record in admin_users.</li>
              <li>• Row Level Security policies in Supabase govern all reads and writes.</li>
              <li>• No service-role keys are present in this frontend.</li>
              <li>• This admin app and the customer storefront share the same Supabase project.</li>
            </ul>
          </section>

          <section className="mfh-card p-5">
            <div className="flex items-center gap-2">
              <Info className="size-4 text-gold" />
              <h2 className="text-sm font-semibold text-ink">Storefront link</h2>
            </div>
            {STOREFRONT_URL ? (
              <a
                href={STOREFRONT_URL}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block text-xs font-semibold text-gold hover:text-ink"
              >
                Open customer storefront →
              </a>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Set <code className="rounded bg-ivory px-1 font-mono text-[11px]">VITE_STOREFRONT_URL</code>{' '}
                in <code className="rounded bg-ivory px-1 font-mono text-[11px]">.env.local</code>{' '}
                to enable the storefront shortcut in the navigation.
              </p>
            )}
            {settings?.email && (
              <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
                Business contact:{' '}
                <a href={`mailto:${settings.email}`} className="font-medium text-ink hover:text-gold">
                  {settings.email}
                </a>
              </p>
            )}
          </section>
        </aside>
      </div>
    </>
  )
}
