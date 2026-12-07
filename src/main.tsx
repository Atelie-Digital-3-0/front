import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { initObservability } from './observability/faro'
import { ErrorBoundary } from './observability/ErrorBoundary'

import App from './App.tsx'
import './global.css'

import { ThemeProvider } from './providers/theme-provider.tsx'
import {AuthProvider} from './providers/authProvider.tsx'

// Antes do render: captura Web Vitals, erros e a navegação desde o primeiro paint.
initObservability()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>,
)
