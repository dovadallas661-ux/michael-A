type SupabaseLikeError = {
  message?: string
  code?: string
  details?: string | null
  hint?: string | null
  status?: number
  statusCode?: string
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (!error) return fallback

  if (typeof error === 'string') return error

  if (error instanceof Error) {
    return error.message || fallback
  }

  const err = error as SupabaseLikeError
  const code = err.code ?? err.statusCode
  const raw = err.message ?? err.details ?? fallback

  if (code === '23505') {
    return 'A record with this value already exists. Please choose a different name or slug.'
  }
  if (code === '23503') {
    return 'This item is still referenced by other records. Reassign or remove those records before deleting.'
  }
  if (code === '23514' || code === '22P02') {
    return `Invalid value: ${raw}`
  }
  if (code === '42501' || err.status === 401 || err.status === 403) {
    return 'Permission denied by Supabase Row Level Security. Confirm the administrator account is authorised in admin_users and has the required policies.'
  }
  if (code === 'PGRST205') {
    return 'The requested database table is not available in this Supabase project.'
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'You appear to be offline. Check your connection and try again.'
  }

  return raw || fallback
}
