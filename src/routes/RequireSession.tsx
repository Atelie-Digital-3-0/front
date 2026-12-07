import { useEffect, useRef } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../providers/toastContext'

export function RequireSession({ artisan = false }: { artisan?: boolean }) {
  const { user, login, isLoggingOut } = useAuth()
  const location = useLocation()
  const redirecting = useRef(false)
  const incompleteNotice = useRef(false)
  const notify = useToast()
  useEffect(() => {
    if (!user && !isLoggingOut && !redirecting.current) {
      redirecting.current = true
      void login(location.pathname + location.search)
    }
  }, [user, isLoggingOut, login, location.pathname, location.search])
  useEffect(() => {
    if (!user?.accountIncomplete || location.pathname.startsWith('/profile')) {
      incompleteNotice.current = false
      return
    }
    if (!incompleteNotice.current) {
      incompleteNotice.current = true
      notify('warning', 'Complete seu cadastro para continuar.')
    }
  }, [user?.accountIncomplete, location.pathname, notify])
  if (isLoggingOut) return <Navigate to="/" replace />
  if (!user) return <p className="p-8 text-text">Redirecionando para entrar...</p>
  if (user.accountIncomplete && !location.pathname.startsWith('/profile')) return <Navigate to="/profile" replace />
  if (artisan && !user.roles.includes('ARTISAN') && location.pathname !== '/artisan/store/new') {
    return <Navigate to="/403" replace />
  }
  return <Outlet />
}
