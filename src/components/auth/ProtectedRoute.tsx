import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { ShieldAlert, LogOut } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { Button } from '../ui/Button'
import { Spinner } from '../ui/States'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status)
  const authError = useAuthStore((s) => s.authError)
  const signOut = useAuthStore((s) => s.signOut)
  const location = useLocation()

  if (status === 'initializing') {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-3 bg-ivory text-muted">
        <Spinner className="size-7" />
        <p className="text-sm">Verifying administrator session…</p>
      </div>
    )
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (status !== 'authorized') {
    return (
      <div className="flex min-h-svh items-center justify-center bg-ivory p-4">
        <div className="mfh-card max-w-md p-8 text-center">
          <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-danger-bg text-danger">
            <ShieldAlert className="size-6" />
          </span>
          <h1 className="mfh-subheading">Administrator access denied</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {authError ||
              'Your account could not be authorised against the admin_users table. Access is restricted to authorised administrators.'}
          </p>
          <Button className="mt-6" variant="secondary" icon={<LogOut className="size-4" />} onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
