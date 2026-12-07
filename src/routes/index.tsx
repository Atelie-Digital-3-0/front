import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { AppRoutes } from './app-routes'
import {AuthRoutes} from './auth-routes'
import {ArtisianRoutes} from './artisian-routes'
import { RequireSession } from './RequireSession'
import { AccountCompletionRedirect } from './AccountCompletionRedirect'



export function Router() {
  const { isLoading } = useAuth()

  if (isLoading) return <div>Carregando...</div>

  
  return (
    <BrowserRouter>
      <AccountCompletionRedirect />
      <Routes>
        <Route path="/auth/*" element={<AuthRoutes />} />
        <Route element={<RequireSession artisan />}>
          <Route path="/artisan/*" element={<ArtisianRoutes />} />
        </Route>
        <Route path="/*" element={<AppRoutes />} />
      </Routes>
    </BrowserRouter>
  )
}
