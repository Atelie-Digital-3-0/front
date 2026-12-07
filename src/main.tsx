import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App.tsx'
import './global.css'

import { ThemeProvider } from './providers/theme-provider.tsx'
import {AuthProvider} from './providers/authProvider.tsx'
import { ToastProvider } from './providers/toastProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider><App /></ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>,
)
