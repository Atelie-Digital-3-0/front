import { useEffect, useRef } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export function RequireSession({ artisan = false }: { artisan?: boolean }) {
  const { user, login } = useAuth()
  const location = useLocation()
  const redirecting = useRef(false)
  useEffect(() => {
    if (!user && !redirecting.current) {
      redirecting.current = true
      void login(location.pathname + location.search)
    }
  }, [user, login, location.pathname, location.search])
  if (!user) return <p className="p-8 text-text">Redirecionando para entrar...</p>
  if (user.accountIncomplete && !location.pathname.startsWith('/profile')) return <Navigate to="/profile" replace />
  if (artisan && !user.roles.includes('ARTISAN') && location.pathname !== '/artisan/store/new') {
    return <Navigate to="/403" replace />
  }
  return <Outlet />
}
