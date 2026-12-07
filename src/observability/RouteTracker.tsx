import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { setView } from './telemetry'

/**
 * Atualiza a "view" do Faro a cada navegação com a rota normalizada
 * (`/product/:id`), para agrupar Web Vitals, erros e eventos por página.
 */
export function RouteTracker() {
  const { pathname } = useLocation()
  useEffect(() => { setView(pathname) }, [pathname])
  return null
}
