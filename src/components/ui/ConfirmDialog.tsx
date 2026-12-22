import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Modal } from './Modal'
import { Button } from './Button'

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = true,
  requirePhrase,
  onError,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => Promise<void> | void
  title: string
  description: string
  confirmLabel?: string
  destructive?: boolean
  requirePhrase?: string
  onError?: (error: unknown) => void
}) {
  const [phrase, setPhrase] = useState('')
  const [busy, setBusy] = useState(false)

  const canConfirm = !requirePhrase || phrase.trim() === requirePhrase

  const handleConfirm = async () => {
    if (!canConfirm || busy) return
    setBusy(true)
    try {
      await onConfirm()
      setPhrase('')
      onClose()
    } catch (error) {
      onError?.(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : () => { setPhrase(''); onClose() }}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={() => { setPhrase(''); onClose() }} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={destructive ? 'danger' : 'primary'}
            loading={busy}
            disabled={!canConfirm}
            onClick={() => void handleConfirm()}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-3">
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-full ${destructive ? 'bg-danger-bg text-danger' : 'bg-gold-light text-gold'}`}
        >
          <AlertTriangle className="size-5" />
        </span>
        <div className="space-y-3 text-sm text-ink-soft">
          <p className="leading-relaxed">{description}</p>
          {requirePhrase && (
            <div>
              <label className="mfh-label" htmlFor="confirm-phrase">
                Type <span className="font-semibold text-ink">{requirePhrase}</span> to continue
              </label>
              <input
                id="confirm-phrase"
                className="mfh-input"
                value={phrase}
                onChange={(e) => setPhrase(e.target.value)}
                placeholder={requirePhrase}
                autoComplete="off"
              />
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
