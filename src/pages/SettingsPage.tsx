import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ImagePlus, Save, Trash2, X } from 'lucide-react'
import { getStoreSettings } from '../lib/data'
import { getErrorMessage } from '../lib/errors'
import { formatDateTime } from '../lib/format'
import { supabase } from '../lib/supabase'
import {
  deleteStorageObjectIfUnreferenced,
  uploadImage,
  validateImageFile,
} from '../lib/storage'
import { useToastStore } from '../store/toastStore'
import { Button } from '../components/ui/Button'
import { FormField } from '../components/ui/FormField'
import { ImageFrame } from '../components/ui/ImageFrame'
import { LoadingState, PageHeader } from '../components/ui/States'
import { AnnouncementsPanel } from '../components/settings/AnnouncementsPanel'
import type { AppearanceSettings, SocialLinks, StoreSettings } from '../lib/types'

type SettingsForm = {
  business_name: string
  description: string
  email: string
  phone: string
  instagram: string
  facebook: string
  tiktok: string
  whatsapp: string
  other: string
  theme: 'light' | 'dark'
}

const emptyForm: SettingsForm = {
  business_name: '',
  description: '',
  email: '',
  phone: '',
  instagram: '',
  facebook: '',
  tiktok: '',
  whatsapp: '',
  other: '',
  theme: 'light',
}

function toForm(settings: StoreSettings | null): SettingsForm {
  if (!settings) return emptyForm
  const social = settings.social_links ?? {}
  return {
    business_name: settings.business_name ?? '',
    description: settings.description ?? '',
    email: settings.email ?? '',
    phone: settings.phone ?? '',
    instagram: social.instagram ?? '',
    facebook: social.facebook ?? '',
    tiktok: social.tiktok ?? '',
    whatsapp: social.whatsapp ?? '',
    other: social.other ?? '',
    theme: settings.appearance?.theme === 'dark' ? 'dark' : 'light',
  }
}

export function SettingsPage() {
  const [tab, setTab] = useState<'general' | 'announcements'>('general')
  const [settings, setSettings] = useState<StoreSettings | null>(null)
  const [form, setForm] = useState<SettingsForm>(emptyForm)
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [removeLogo, setRemoveLogo] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toast = useToastStore()

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getStoreSettings()
      setSettings(data)
      setForm(toForm(data))
      setLogoUrl(data?.logo_url ?? null)
      setPendingFile(null)
      setRemoveLogo(false)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load store settings.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const setField = <K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleLogoFile = (file: File | undefined) => {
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
    setRemoveLogo(false)
  }

  const handleSave = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!form.business_name.trim()) return setError('Business name is required.')
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return setError('Enter a valid contact email address.')
    }

    setSaving(true)
    let uploadedUrl: string | null = null
    try {
      if (pendingFile) {
        const uploaded = await uploadImage(pendingFile, 'settings')
        uploadedUrl = uploaded.url
      }

      const socialLinks: SocialLinks = {
        ...(settings?.social_links ?? {}),
        instagram: form.instagram.trim() || undefined,
        facebook: form.facebook.trim() || undefined,
        tiktok: form.tiktok.trim() || undefined,
        whatsapp: form.whatsapp.trim() || undefined,
        other: form.other.trim() || undefined,
      }
      // Keep only keys managed by this form plus any existing custom keys.
      for (const key of ['instagram', 'facebook', 'tiktok', 'whatsapp', 'other']) {
        if (!socialLinks[key]) delete socialLinks[key]
      }

      const appearance: AppearanceSettings = {
        ...(settings?.appearance ?? {}),
        theme: form.theme,
      }

      const payload = {
        business_name: form.business_name.trim(),
        description: form.description.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        social_links: socialLinks,
        appearance,
        logo_url: removeLogo ? null : uploadedUrl ?? logoUrl,
      }

      const result = settings
        ? await supabase
            .from('store_settings')
            .update(payload)
            .eq('id', settings.id)
        : await supabase.from('store_settings').insert(payload)

      if (result.error) throw result.error

      if (uploadedUrl && settings?.logo_url && settings.logo_url !== uploadedUrl) {
        await deleteStorageObjectIfUnreferenced(settings.logo_url).catch(() => undefined)
      }
      if (removeLogo && settings?.logo_url) {
        await deleteStorageObjectIfUnreferenced(settings.logo_url).catch(() => undefined)
      }

      toast.success('Store settings saved.')
      await load()
    } catch (err) {
      if (uploadedUrl) await deleteStorageObjectIfUnreferenced(uploadedUrl).catch(() => undefined)
      setError(getErrorMessage(err, 'Could not save store settings.'))
    } finally {
      setSaving(false)
    }
  }

  const displayedLogo = previewUrl ?? (removeLogo ? null : logoUrl)

  return (
    <>
      <PageHeader
        eyebrow="Storefront configuration"
        title="Store settings"
        description="Business details, social links, appearance and storefront announcements, all stored in Supabase."
      />

      <div className="mb-5 inline-flex rounded-sm border border-line bg-white p-1">
        <button
          type="button"
          onClick={() => setTab('general')}
          className={`rounded-sm px-4 py-2 text-xs font-semibold transition ${tab === 'general' ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
        >
          Business & appearance
        </button>
        <button
          type="button"
          onClick={() => setTab('announcements')}
          className={`rounded-sm px-4 py-2 text-xs font-semibold transition ${tab === 'announcements' ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
        >
          Announcements
        </button>
      </div>

      {tab === 'announcements' ? (
        <AnnouncementsPanel />
      ) : loading ? (
        <LoadingState label="Loading store settings…" />
      ) : (
        <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
          {error && (
            <div role="alert" className="rounded-sm border border-danger/25 bg-danger-bg px-4 py-3 text-sm text-danger">
              {error}
            </div>
          )}

          <section className="mfh-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="mfh-subheading">Business information</h2>
                <p className="text-xs text-muted">
                  Used for storefront branding and customer contact details.
                </p>
              </div>
              {settings?.updated_at && (
                <span className="text-[11px] text-muted">
                  Last saved {formatDateTime(settings.updated_at)}
                </span>
              )}
            </div>

            <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start">
              <div className="shrink-0">
                <p className="mfh-label">Business logo</p>
                <ImageFrame
                  src={displayedLogo}
                  alt={form.business_name ? `${form.business_name} logo` : 'Business logo'}
                  className="size-28 rounded-sm border border-line bg-ivory/50 p-2 object-contain"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-line-strong bg-white px-2.5 py-1.5 text-[11px] font-semibold text-ink transition hover:border-gold/50">
                    <ImagePlus className="size-3.5 text-gold" />
                    {displayedLogo ? 'Replace' : 'Upload'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                      className="sr-only"
                      disabled={saving}
                      onChange={(e) => {
                        handleLogoFile(e.target.files?.[0])
                        e.target.value = ''
                      }}
                    />
                  </label>
                  {displayedLogo && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="px-2 text-[11px] text-danger hover:bg-danger-bg hover:text-danger"
                      icon={<Trash2 className="size-3.5" />}
                      disabled={saving}
                      onClick={() => {
                        if (previewUrl) URL.revokeObjectURL(previewUrl)
                        setPendingFile(null)
                        setPreviewUrl(null)
                        setLogoUrl(null)
                        setRemoveLogo(true)
                      }}
                    >
                      Remove
                    </Button>
                  )}
                  {pendingFile && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="px-2 text-[11px]"
                      icon={<X className="size-3.5" />}
                      disabled={saving}
                      onClick={() => {
                        if (previewUrl) URL.revokeObjectURL(previewUrl)
                        setPendingFile(null)
                        setPreviewUrl(null)
                      }}
                    >
                      Discard
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid flex-1 gap-4 sm:grid-cols-2">
                <FormField label="Business name" htmlFor="settings-name" required>
                  <input
                    id="settings-name"
                    className="mfh-input"
                    value={form.business_name}
                    onChange={(e) => setField('business_name', e.target.value)}
                    placeholder="Michael Fashion Hub"
                  />
                </FormField>
                <FormField label="Contact email" htmlFor="settings-email">
                  <input
                    id="settings-email"
                    type="email"
                    className="mfh-input"
                    value={form.email}
                    onChange={(e) => setField('email', e.target.value)}
                    placeholder="hello@example.com"
                  />
                </FormField>
                <FormField label="Contact phone" htmlFor="settings-phone">
                  <input
                    id="settings-phone"
                    type="tel"
                    className="mfh-input"
                    value={form.phone}
                    onChange={(e) => setField('phone', e.target.value)}
                    placeholder="+234 901 146 0775"
                  />
                </FormField>
                <FormField label="Business description" htmlFor="settings-description" className="sm:col-span-2">
                  <textarea
                    id="settings-description"
                    className="mfh-input min-h-[92px] resize-y"
                    value={form.description}
                    onChange={(e) => setField('description', e.target.value)}
                    placeholder="A short description of the fashion house."
                  />
                </FormField>
              </div>
            </div>
          </section>

          <section className="mfh-card p-5 sm:p-6">
            <h2 className="mfh-subheading">Social media & contact</h2>
            <p className="mt-1 text-xs text-muted">Stored in the social_links JSON field.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <FormField label="Instagram" htmlFor="settings-instagram" hint="Profile URL or @handle">
                <input
                  id="settings-instagram"
                  className="mfh-input"
                  value={form.instagram}
                  onChange={(e) => setField('instagram', e.target.value)}
                  placeholder="https://instagram.com/…"
                />
              </FormField>
              <FormField label="Facebook" htmlFor="settings-facebook" hint="Page URL">
                <input
                  id="settings-facebook"
                  className="mfh-input"
                  value={form.facebook}
                  onChange={(e) => setField('facebook', e.target.value)}
                  placeholder="https://facebook.com/…"
                />
              </FormField>
              <FormField label="TikTok" htmlFor="settings-tiktok" hint="Profile URL or @handle">
                <input
                  id="settings-tiktok"
                  className="mfh-input"
                  value={form.tiktok}
                  onChange={(e) => setField('tiktok', e.target.value)}
                  placeholder="https://tiktok.com/…"
                />
              </FormField>
              <FormField label="WhatsApp" htmlFor="settings-whatsapp" hint="wa.me link or phone number">
                <input
                  id="settings-whatsapp"
                  className="mfh-input"
                  value={form.whatsapp}
                  onChange={(e) => setField('whatsapp', e.target.value)}
                  placeholder="https://wa.me/2349011460775"
                />
              </FormField>
              <FormField label="Other social link" htmlFor="settings-other" className="sm:col-span-2">
                <input
                  id="settings-other"
                  className="mfh-input"
                  value={form.other}
                  onChange={(e) => setField('other', e.target.value)}
                  placeholder="Any additional link or profile"
                />
              </FormField>
            </div>
          </section>

          <section className="mfh-card p-5 sm:p-6">
            <h2 className="mfh-subheading">Storefront appearance</h2>
            <p className="mt-1 text-xs text-muted">
              Persisted in the appearance JSON field. Additional existing appearance keys are
              preserved when saving.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {(['light', 'dark'] as const).map((theme) => (
                <label
                  key={theme}
                  className={`flex cursor-pointer items-center justify-between rounded-sm border p-4 transition ${form.theme === theme ? 'border-gold bg-gold-light/40' : 'border-line bg-white hover:border-line-strong'}`}
                >
                  <span>
                    <span className="block text-sm font-semibold capitalize text-ink">
                      {theme} theme
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {theme === 'light'
                        ? 'Warm ivory and white presentation'
                        : 'Dark storefront presentation'}
                    </span>
                  </span>
                  <input
                    type="radio"
                    name="appearance-theme"
                    value={theme}
                    checked={form.theme === theme}
                    onChange={() => setField('theme', theme)}
                    className="size-4 accent-[#b08d57]"
                  />
                </label>
              ))}
            </div>
          </section>

          <div className="flex justify-end">
            <Button type="submit" loading={saving} icon={saving ? undefined : <Save className="size-4" />}>
              {saving ? 'Saving…' : 'Save settings'}
            </Button>
          </div>
        </form>
      )}
    </>
  )
}
