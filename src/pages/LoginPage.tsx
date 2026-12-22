import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUpRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import { STOREFRONT_URL } from '../lib/config'
import { Button } from '../components/ui/Button'
import { AlertCircle } from 'lucide-react'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)

  const status = useAuthStore((s) => s.status)
  const authError = useAuthStore((s) => s.authError)
  const signingIn = useAuthStore((s) => s.signingIn)
  const signIn = useAuthStore((s) => s.signIn)
  const clearError = useAuthStore((s) => s.clearError)

  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  if (status === 'authorized') {
    return <Navigate to={from} replace />
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setValidationError(null)
    clearError()

    if (!email.trim() || !password) {
      setValidationError('Enter both your email address and password.')
      return
    }

    await signIn(email, password)
    if (useAuthStore.getState().status === 'authorized') {
      navigate(from, { replace: true })
    }
  }

  const errorMessage = validationError ?? authError

  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-line bg-espresso p-12 text-[#f3eee6] lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              'linear-gradient(90deg, #f3eee6 1px, transparent 1px), linear-gradient(#f3eee6 1px, transparent 1px)',
            backgroundSize: '72px 72px',
          }}
          aria-hidden
        />
        <div className="relative flex items-center gap-3">
          <span className="flex size-10 items-center justify-center border border-gold font-display text-[17px] tracking-[-0.06em] text-gold">
            MF
          </span>
          <div>
            <p className="font-display text-[22px] font-semibold leading-none tracking-[-0.01em] text-[#f3eee6]">
              Michael Fashion Hub
            </p>
            <p className="mt-1.5 text-[8px] font-medium uppercase tracking-[0.22em] text-[#d8cabb]">
              Men's Fashion House
            </p>
          </div>
        </div>

        <div className="relative max-w-lg">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#d8cabb]">
            Administration
          </p>
          <div className="mt-6 mb-6 h-px w-14 bg-gold" />
          <h1 className="font-display text-6xl font-medium leading-[0.96] tracking-[-0.04em] text-[#f3eee6]">
            The house,
            <br />
            <i className="font-medium text-[#e8d6bb]">carefully curated.</i>
          </h1>
          <p className="mt-6 max-w-md text-sm leading-[1.9] text-[#d8cdc0]">
            Manage the catalogue, imagery, archive and storefront presentation from a single
            private workspace connected directly to your live store.
          </p>
        </div>

        <div className="relative flex items-center gap-2 text-[11px] tracking-[0.04em] text-[#d8cdc0]">
          <ShieldCheck className="size-4 text-gold" />
          <span>Authorised administrator access only</span>
        </div>
      </div>

      <div className="flex flex-col justify-center bg-paper px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-[420px]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <span className="flex size-10 items-center justify-center border border-gold font-display text-[17px] tracking-[-0.06em] text-gold">
              MF
            </span>
            <div>
              <p className="font-display text-[22px] font-semibold leading-none tracking-[-0.01em] text-ink">
                Michael Fashion Hub
              </p>
              <p className="mt-1.5 text-[8px] font-medium uppercase tracking-[0.22em] text-muted">
                Administration
              </p>
            </div>
          </div>

          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
            Private access
          </p>
          <h2 className="mt-3 font-display text-4xl font-medium tracking-[-0.02em] text-ink">Administrator sign in</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Use the authorised administrator credentials to continue.
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-2.5 border border-danger/25 bg-danger-bg px-3.5 py-3 text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-8 space-y-5">
            <div>
              <label className="mfh-label" htmlFor="login-email">
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted/70" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mfh-input pl-10"
                  placeholder="admin@example.com"
                  disabled={signingIn}
                />
              </div>
            </div>

            <div>
              <label className="mfh-label" htmlFor="login-password">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted/70" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mfh-input pl-10 pr-10"
                  placeholder="Enter your password"
                  disabled={signingIn}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-muted transition hover:text-ink"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" loading={signingIn}>
              {signingIn ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-6 text-xs leading-relaxed text-muted">
            Public registration is disabled. Access requires a Supabase Auth session listed in the{' '}
            <code className="bg-ivory px-1.5 py-0.5 font-mono text-[11px] text-ink-soft">
              admin_users
            </code>{' '}
            table.
          </p>

          {STOREFRONT_URL && (
            <a
              href={STOREFRONT_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-8 inline-flex items-center gap-1.5 border-b border-gold/40 pb-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-gold transition hover:border-gold hover:text-ink"
            >
              View customer storefront <ArrowUpRight className="size-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
