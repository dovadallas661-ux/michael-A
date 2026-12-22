import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useToastStore } from '../../store/toastStore'

export function ToastContainer() {
  const { toasts, dismiss } = useToastStore()

  if (toasts.length === 0) return null

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map((toast) => {
        const styles = {
          success: 'border-success/25 bg-white text-success',
          error: 'border-danger/25 bg-white text-danger',
          info: 'border-gold/30 bg-white text-gold',
        }[toast.kind]
        const Icon = {
          success: CheckCircle2,
          error: AlertCircle,
          info: Info,
        }[toast.kind]

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-sm border px-4 py-3 shadow-[0_12px_32px_rgba(23,20,17,0.12)] ${styles}`}
          >
            <Icon className="mt-0.5 size-4 shrink-0" />
            <p className="flex-1 text-sm leading-snug text-ink-soft">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="p-0.5 text-muted transition hover:text-ink"
            >
              <X className="size-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
