import { createContext } from 'react'

export type SessionUser = {
  name: string; roles: string[]; accountIncomplete: boolean
  firstName: string; lastName: string; email: string
  profileImageUrl?: string | null
}
export type AuthContextType = {
  user: SessionUser | null
  isLoading: boolean
  isLoggingOut: boolean
  authError: string | null
  login: (returnTo?: string, provider?: 'google') => Promise<void>
  register: () => Promise<void>
  logout: () => void
  refreshSession: () => Promise<SessionUser>
  reauthenticate: (returnTo: string) => Promise<void>
  setProfileImageUrl: (url: string | null) => void
  markAccountIncomplete: () => void
}

export const AuthContext = createContext<AuthContextType>({
  user: null, isLoading: true, isLoggingOut: false, authError: null,
  login: async () => {}, register: async () => {}, logout: () => {}, refreshSession: async () => ({
    name: '', roles: [], accountIncomplete: true, firstName: '', lastName: '', email: '',
  }),
  reauthenticate: async () => {},
  setProfileImageUrl: () => {},
  markAccountIncomplete: () => {},
})
