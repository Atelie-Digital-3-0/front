import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { OidcClient } from '../auth/oidc'
import { ApiError } from '../services/api'
import { api, setApiAccessToken } from '../services'
import { AuthContext, type SessionUser } from './authContext'

type AccountResponse = { first_name: string; last_name: string; email: string; profile_image_url: string | null }
type Claims = { given_name?: string; family_name?: string; email?: string; preferred_username?: string; realm_access?: { roles?: string[] }; resource_access?: Record<string, { roles?: string[] }> }
const CALLBACK_RETRY_KEY = 'atelie.auth.callback-retry'
const CROSS_TAB_AUTH_KEY = 'atelie.auth.cross-tab'
const CROSS_TAB_PENDING_KEY = 'atelie.auth.cross-tab-pending'
const CROSS_TAB_REQUEST_KEY = 'atelie.auth.cross-tab-request'
const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms))
function sendCrossTabSignal(action: 'login' | 'confirmed' | 'logout') {
  try { window.localStorage.setItem(CROSS_TAB_AUTH_KEY, JSON.stringify({ action, at: Date.now() })) }
  catch { return }
}
const localKeycloakUrl = window.location.hostname === 'localhost' ? 'http://localhost:8180' : window.location.origin

const oidc = new OidcClient({
  baseUrl: import.meta.env.VITE_KEYCLOAK_URL || localKeycloakUrl,
  realm: import.meta.env.VITE_KEYCLOAK_REALM || 'atelie',
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID || 'atelie-web',
  redirectUri: `${window.location.origin}/auth/callback`,
}, window.sessionStorage, url => window.location.assign(url))

function claims(token: string): Claims {
  const payload = token.split('.')[1]
  if (!payload) return {}
  try { return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as Claims }
  catch { return {} }
}

async function validateSession(token: string): Promise<SessionUser> {
  setApiAccessToken(token)
  const tokenClaims = claims(token)
  const roles = [...new Set([
    ...(tokenClaims.realm_access?.roles ?? []),
    ...Object.values(tokenClaims.resource_access ?? {}).flatMap(value => value.roles ?? []),
  ])]
  // A ausência de conta e falhas temporárias da API são tratadas abaixo com
  // respostas diferentes para não atrasar o cadastro de um usuário novo.
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const account = await api.get<AccountResponse>('/api/accounts/me')
      console.info('[auth] Perfil confirmado', { attempt: attempt + 1 })
      return {
        name: [account.first_name, account.last_name].filter(Boolean).join(' ') || tokenClaims.given_name || 'Usuário',
        roles, accountIncomplete: false, firstName: account.first_name ?? '',
        lastName: account.last_name ?? '', email: account.email ?? tokenClaims.email ?? '',
        profileImageUrl: account.profile_image_url,
      }
    } catch (error) {
      const status = error instanceof ApiError ? error.status : null
      console.warn('[auth] Consulta do perfil falhou', { attempt: attempt + 1, status })
      if (error instanceof ApiError && error.status === 403 && error.message === 'ACCOUNT_INCOMPLETE') {
        return {
          name: tokenClaims.given_name || tokenClaims.preferred_username || 'Usuário',
          roles, accountIncomplete: true, firstName: tokenClaims.given_name ?? '',
          lastName: tokenClaims.family_name ?? '', email: tokenClaims.email ?? '',
        }
      }
      // Contas criadas pelo cadastro do Keycloak só são persistidas quando o
      // usuário conclui o perfil. O 404 aqui é esperado, então não há motivo
      // para repetir a consulta antes de abrir o formulário.
      if (error instanceof ApiError && error.status === 404) {
        return {
          name: tokenClaims.given_name || tokenClaims.preferred_username || 'Usuário',
          roles, accountIncomplete: true, firstName: tokenClaims.given_name ?? '',
          lastName: tokenClaims.family_name ?? '', email: tokenClaims.email ?? '',
        }
      }
      if (attempt < 5 && (status === 401 || status === 429 || (status !== null && status >= 500) || status === null)) {
        await wait(300 * 2 ** attempt)
        continue
      }
      setApiAccessToken(null)
      throw error
    }
  }
  throw new Error('Não foi possível validar a sessão.')
}

async function establishSession(token: string): Promise<SessionUser> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await validateSession(token)
    } catch (error) {
      if (!(error instanceof ApiError && (error.status === 401 || error.status === 403)) || attempt === 2) throw error
      console.info('[auth] Sessão ainda não aceita pela API; renovando token', { attempt: attempt + 1, status: error.status })
      await wait(500 * 2 ** attempt)
      token = await oidc.refresh() ?? token
    }
  }
  throw new Error('Não foi possível validar a sessão.')
}

let initialization: Promise<SessionUser | null> | null = null

async function initialize(): Promise<SessionUser | null> {
  if (window.location.pathname === '/auth/callback') {
    let result: Awaited<ReturnType<typeof oidc.callback>>
    try {
      result = await oidc.callback(window.location.href)
    } catch (error) {
      // Links de confirmação podem abrir em outra aba, sem a transação PKCE
      // guardada na sessionStorage da aba que iniciou o cadastro. Mostre a
      // confirmação nesta aba e avise a aba original para iniciar seu próprio login.
      if (error instanceof Error && error.message === 'Transação de autenticação ausente') {
        sendCrossTabSignal('confirmed')
        window.history.replaceState(null, '', '/auth/confirmed')
        return null
      }
      throw error
    }
    if (result.error === 'login_required') {
      window.sessionStorage.removeItem(CROSS_TAB_PENDING_KEY)
      window.sessionStorage.removeItem('atelie.auth.has-session')
      window.history.replaceState(null, '', result.returnTo)
      return null
    }
    if (result.error && ['temporarily_unavailable', 'server_error'].includes(result.error)
        && !window.sessionStorage.getItem(CALLBACK_RETRY_KEY)) {
      window.sessionStorage.setItem(CALLBACK_RETRY_KEY, '1')
      await wait(800)
      await oidc.login(result.returnTo)
      return null
    }
    if (result.error || !result.accessToken) throw new Error('Autenticação não concluída')
    const session = await establishSession(result.accessToken)
    window.sessionStorage.removeItem(CALLBACK_RETRY_KEY)
    if (session.accountIncomplete && result.returnTo !== '/profile') {
      window.sessionStorage.setItem('atelie.account-completion-notice', '1')
    }
    window.history.replaceState(null, '', session.accountIncomplete ? '/profile' : result.returnTo)
    return session
  }
  if (window.sessionStorage.getItem('atelie.auth.has-session')) {
    await oidc.login(window.location.pathname + window.location.search, undefined, 'none')
  }
  return null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    initialization ??= initialize()
    initialization.then(session => {
      if (session) {
        window.sessionStorage.setItem('atelie.auth.has-session', '1')
        const wasCrossTabLogin = window.sessionStorage.getItem(CROSS_TAB_PENDING_KEY) === '1'
        window.sessionStorage.removeItem(CROSS_TAB_PENDING_KEY)
        if (!wasCrossTabLogin) {
          sendCrossTabSignal('login')
        }
      }
      if (active) { setUser(session); setAuthError(null); setIsLoading(false) }
    }).catch((error: unknown) => {
      oidc.clear()
      setApiAccessToken(null)
      window.sessionStorage.removeItem(CROSS_TAB_PENDING_KEY)
      window.sessionStorage.removeItem('atelie.auth.has-session')
      if (window.location.pathname === '/auth/callback') {
        window.history.replaceState(null, '', '/auth/callback')
      }
      if (active) {
        setAuthError(error instanceof Error ? error.message : 'Não foi possível concluir a autenticação.')
        setUser(null)
        setIsLoading(false)
      }
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    function beginCrossTabLogin() {
      window.sessionStorage.removeItem(CROSS_TAB_REQUEST_KEY)
      window.sessionStorage.setItem(CROSS_TAB_PENDING_KEY, '1')
      void oidc.login('/profile', undefined, 'none').catch(() => {
        window.sessionStorage.removeItem(CROSS_TAB_PENDING_KEY)
      })
    }

    if (!isLoading && !user && window.sessionStorage.getItem(CROSS_TAB_REQUEST_KEY) === '1') {
      beginCrossTabLogin()
    }

    function onStorage(event: StorageEvent) {
      if (event.key !== CROSS_TAB_AUTH_KEY || !event.newValue) return
      let action: string | undefined
      try { action = (JSON.parse(event.newValue) as { action?: string }).action } catch { return }
      if ((action === 'login' || action === 'confirmed') && !user) {
        window.sessionStorage.setItem(CROSS_TAB_REQUEST_KEY, '1')
        if (!isLoading) beginCrossTabLogin()
      } else if (action === 'logout') {
        oidc.clear()
        setApiAccessToken(null)
        window.sessionStorage.removeItem('atelie.auth.has-session')
        window.sessionStorage.removeItem(CROSS_TAB_REQUEST_KEY)
        setUser(null)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [user, isLoading])

  useEffect(() => {
    if (!user) return
    const timer = window.setInterval(async () => {
      if (Date.now() < oidc.expiry - 60_000) return
      try {
        const token = await oidc.refresh()
        if (!token) throw new Error('Sessão expirada')
        setUser(await validateSession(token))
      } catch {
        oidc.clear()
        setApiAccessToken(null)
        window.sessionStorage.removeItem('atelie.auth.has-session')
        setUser(null)
      }
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [user])

  const login = useCallback((returnTo?: string, provider?: 'google') => oidc.login(returnTo ?? window.location.pathname, provider), [])
  const register = useCallback(() => oidc.login('/profile', undefined, undefined, 'registrations'), [])
  const logout = useCallback(() => {
    setIsLoggingOut(true)
    setUser(null); setApiAccessToken(null)
    window.sessionStorage.removeItem('atelie.auth.has-session')
    window.sessionStorage.removeItem('atelie.wallet.pending-withdrawal')
    sendCrossTabSignal('logout')
    oidc.logout()
  }, [])
  const refreshSession = useCallback(async () => {
    const token = await oidc.refresh()
    if (!token) throw new Error('Não foi possível renovar a sessão')
    const refreshed = await validateSession(token)
    setUser(refreshed)
    return refreshed
  }, [])
  const reauthenticate = useCallback((returnTo: string) => oidc.login(returnTo, undefined, 'login'), [])
  const setProfileImageUrl = useCallback((url: string | null) => {
    setUser(current => current ? { ...current, profileImageUrl: url } : current)
  }, [])
  const markAccountIncomplete = useCallback(() => {
    setUser(current => current ? { ...current, accountIncomplete: true } : current)
  }, [])

  return <AuthContext.Provider value={{ user, isLoading, isLoggingOut, authError, login, register, logout, refreshSession, reauthenticate, setProfileImageUrl, markAccountIncomplete }}>{children}</AuthContext.Provider>
}
