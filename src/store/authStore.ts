import { create } from 'zustand'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { getErrorMessage } from '../lib/errors'

export type AuthStatus =
  | 'initializing'
  | 'unauthenticated'
  | 'authorized'
  | 'unauthorized'
  | 'error'

type AuthState = {
  status: AuthStatus
  user: User | null
  authError: string | null
  signingIn: boolean
  initialized: boolean
  initialize: () => void
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  clearError: () => void
}

let unsubscribe: (() => void) | null = null
let verificationSequence = 0

async function verifyAdminAccess(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    throw new Error(getErrorMessage(error, 'Could not verify administrator authorisation.'))
  }

  return Boolean(data)
}

export const useAuthStore = create<AuthState>((set, get) => {
  const applySession = async (session: Session | null) => {
    const sequence = ++verificationSequence

    if (!session?.user) {
      set({ status: 'unauthenticated', user: null, authError: null, signingIn: false })
      return
    }

    try {
      const isAdmin = await verifyAdminAccess(session.user.id)
      if (sequence !== verificationSequence) return

      if (isAdmin) {
        set({ status: 'authorized', user: session.user, authError: null, signingIn: false })
      } else {
        // Do not keep an authenticated but unauthorised session active.
        await supabase.auth.signOut()
        if (sequence !== verificationSequence) return
        set({
          status: 'unauthorized',
          user: null,
          authError:
            'This account is not listed in admin_users and cannot access the administration area.',
          signingIn: false,
        })
      }
    } catch (error) {
      if (sequence !== verificationSequence) return
      set({
        status: 'error',
        user: null,
        authError: getErrorMessage(error, 'Administrator authorisation check failed.'),
        signingIn: false,
      })
    }
  }

  return {
    status: 'initializing',
    user: null,
    authError: null,
    signingIn: false,
    initialized: false,

    initialize: () => {
      if (unsubscribe) return
      unsubscribe = (() => {
        const { data } = supabase.auth.onAuthStateChange((event, session) => {
          if (event === 'SIGNED_OUT' || !session) {
            verificationSequence++
            set({ status: 'unauthenticated', user: null, signingIn: false })
            return
          }
          if (
            event === 'INITIAL_SESSION' ||
            event === 'SIGNED_IN' ||
            event === 'TOKEN_REFRESHED' ||
            event === 'USER_UPDATED'
          ) {
            void applySession(session)
          }
        })
        return data.subscription.unsubscribe
      })()

      void (async () => {
        try {
          const { data, error } = await supabase.auth.getSession()
          if (error) throw error
          await applySession(data.session)
        } catch (error) {
          set({
            status: 'error',
            authError: getErrorMessage(error, 'Could not restore your session.'),
            signingIn: false,
          })
        } finally {
          set({ initialized: true })
        }
      })()
    },

    signIn: async (email, password) => {
      set({ signingIn: true, authError: null })
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (error) throw error
        await applySession(data.session)
      } catch (error) {
        set({
          status: get().status === 'error' ? 'error' : 'unauthenticated',
          signingIn: false,
          authError: getErrorMessage(error, 'Sign in failed. Check your email and password.'),
        })
      }
    },

    signOut: async () => {
      set({ signingIn: true })
      const { error } = await supabase.auth.signOut()
      if (error) {
        set({
          signingIn: false,
          authError: getErrorMessage(error, 'Could not sign out. Please try again.'),
        })
        return
      }
      verificationSequence++
      set({ status: 'unauthenticated', user: null, authError: null, signingIn: false })
    },

    clearError: () => set({ authError: null }),
  }
})
