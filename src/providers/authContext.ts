import { createContext } from 'react'

export type SessionUser = {
  name: string; roles: string[]; accountIncomplete: boolean
  firstName: string; lastName: string; email: string
}
export type AuthContextType = {
  user: SessionUser | null
  isLoading: boolean
  authError: string | null
  login: (returnTo?: string, provider?: 'google') => Promise<void>
  register: () => Promise<void>
  logout: () => void
  refreshSession: () => Promise<void>
}

export const AuthContext = createContext<AuthContextType>({
  user: null, isLoading: true, authError: null,
  login: async () => {}, register: async () => {}, logout: () => {}, refreshSession: async () => {},
})
