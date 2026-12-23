import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react'
import { getAnnouncements } from '../../lib/data'
import { getErrorMessage } from '../../lib/errors'
import { supabase } from '../../lib/supabase'
import { useToastStore } from '../../store/toastStore'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { FormField } from '../ui/FormField'
import { EmptyState, LoadingState } from '../ui/States'
import { Modal } from '../ui/Modal'
import type { Announcement, AnnouncementPlacement } from '../../lib/types'

export function AnnouncementsPanel() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Announcement | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const [message, setMessage] = useState('')
  const [placement, setPlacement] = useState<AnnouncementPlacement>('top')
  const [sortOrder, setSortOrder] = useState('0')
  const [isEnabled, setIsEnabled] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const toast = useToastStore()

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setAnnouncements(await getAnnouncements())
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load announcements.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const openForm = (announcement: Announcement | null) => {
    setEditing(announcement)
    setMessage(announcement?.message ?? '')
    setPlacement(announcement?.placement ?? 'top')
    setSortOrder(String(announcement?.sort_order ?? 0))
    setIsEnabled(announcement?.is_enabled ?? true)
    setFormError(null)
    setFormOpen(true)
  }

  const handleSave = async (event: FormEvent) => {
    event.preventDefault()
    setFormError(null)
    const trimmed = message.trim()
    if (!trimmed) return setFormError('Enter an announcement message.')
    const order = Number(sortOrder)
    if (!Number.isInteger(order)) return setFormError('Display order must be a whole number.')

    setSaving(true)
    try {
      const payload = {
        message: trimmed,
        placement,
        sort_order: order,
        is_enabled: isEnabled,
      }
      const result = editing
        ? await supabase.from('announcements').update(payload).eq('id', editing.id)
        : await supabase.from('announcements').insert({ id: crypto.randomUUID(), ...payload })
      if (result.error) throw result.error
      toast.success(editing ? 'Announcement updated.' : 'Announcement created.')
      setFormOpen(false)
      await load()
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not save announcement.'))
    } finally {
      setSaving(false)
    }
  }

  const toggleEnabled = async (announcement: Announcement) => {
    setBusyId(announcement.id)
    try {
      const { error: updateError } = await supabase
        .from('announcements')
        .update({ is_enabled: !announcement.is_enabled })
        .eq('id', announcement.id)
      if (updateError) throw updateError
      toast.success(announcement.is_enabled ? 'Announcement disabled.' : 'Announcement enabled.')
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update announcement.'))
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    try {
      const { error: deleteError } = await supabase
        .from('announcements')
        .delete()
        .eq('id', deleteTarget.id)
      if (deleteError) throw deleteError
      toast.success('Announcement deleted.')
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete announcement.'))
    } finally {
      setBusyId(null)
      setDeleteTarget(null)
    }
  }

  return (
    <section className="mfh-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="mfh-subheading">Storefront announcements</h2>
          <p className="text-xs text-muted">
            Top announcements appear above navigation; bottom announcements appear below the footer.
          </p>
        </div>
        <Button icon={<Plus className="size-4" />} onClick={() => openForm(null)}>
          New announcement
        </Button>
      </div>

      {loading && <LoadingState label="Loading announcements…" />}

      {error && <div className="p-5 text-sm text-danger">{error}</div>}

      {!loading && !error && announcements.length === 0 && (
        <div className="p-5">
          <EmptyState
            title="No announcements"
            description="Create a top or bottom storefront message, control its display order, and enable it whenever needed."
            action={
              <Button icon={<Plus className="size-4" />} onClick={() => openForm(null)}>
                New announcement
              </Button>
            }
          />
        </div>
      )}

      {!loading && !error && announcements.length > 0 && (
        <div className="divide-y divide-line">
          {announcements.map((announcement) => (
            <div
              key={announcement.id}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={announcement.placement === 'top' ? 'gold' : 'neutral'}>
                    {announcement.placement === 'top' ? (
                      <ArrowUp className="mr-1 size-3" />
                    ) : (
                      <ArrowDown className="mr-1 size-3" />
                    )}
                    {announcement.placement}
                  </Badge>
                  <Badge tone={announcement.is_enabled ? 'success' : 'neutral'}>
                    {announcement.is_enabled ? 'Enabled' : 'Disabled'}
                  </Badge>
                  <span className="text-[11px] text-muted">Order {announcement.sort_order}</span>
                </div>
                <p className="mt-2 text-sm text-ink">{announcement.message}</p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink-soft">
                  <input
                    type="checkbox"
                    className="size-3.5 accent-[#8d6b3f]"
                    checked={announcement.is_enabled}
                    disabled={busyId === announcement.id}
                    onChange={() => void toggleEnabled(announcement)}
                  />
                  Enabled
                </label>
                <Button
                  size="sm"
                  variant="ghost"
                  className="px-2"
                  aria-label="Edit announcement"
                  title="Edit"
                  icon={<Pencil className="size-4" />}
                  onClick={() => openForm(announcement)}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  className="px-2 text-danger hover:bg-danger-bg hover:text-danger"
                  aria-label="Delete announcement"
                  title="Delete"
                  icon={<Trash2 className="size-4" />}
                  onClick={() => setDeleteTarget(announcement)}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={saving ? () => {} : () => setFormOpen(false)}
        title={editing ? 'Edit announcement' : 'New announcement'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="announcement-form" loading={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Create announcement'}
            </Button>
          </>
        }
      >
        <form id="announcement-form" onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-sm border border-danger/25 bg-danger-bg px-3 py-2 text-sm text-danger">
              {formError}
            </div>
          )}
          <FormField label="Message" htmlFor="announcement-message" required>
            <textarea
              id="announcement-message"
              className="mfh-input min-h-[88px] resize-y"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g. Complimentary delivery on made-to-order outfits this week."
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Placement" htmlFor="announcement-placement" required>
              <select
                id="announcement-placement"
                className="mfh-input"
                value={placement}
                onChange={(e) => setPlacement(e.target.value as AnnouncementPlacement)}
              >
                <option value="top">Top (above navigation)</option>
                <option value="bottom">Bottom (below footer)</option>
              </select>
            </FormField>
            <FormField
              label="Display order"
              htmlFor="announcement-order"
              hint="Lower numbers appear first."
            >
              <input
                id="announcement-order"
                type="number"
                step="1"
                className="mfh-input"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </FormField>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input
              type="checkbox"
              className="size-4 accent-[#8d6b3f]"
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
            />
            Show this announcement on the storefront
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        onError={(err) => toast.error(getErrorMessage(err, 'Could not delete announcement.'))}
        title="Delete announcement?"
        description={`Delete "${deleteTarget?.message ?? ''}"? This cannot be undone.`}
        confirmLabel="Delete announcement"
      />
    </section>
  )
}
