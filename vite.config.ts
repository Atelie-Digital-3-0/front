import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'

const apiTarget = process.env.VITE_API_PROXY_TARGET || 'http://localhost:8080'
const keycloakTarget = process.env.VITE_KEYCLOAK_PROXY_TARGET || 'http://localhost:8180'
// Versão do app enviada na telemetria (app_version no Faro).
const appVersion = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version

// https://vite.dev/config/
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: ['localhost', '127.0.0.1', 'atelie_frontend'],
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
      '/realms': {
        target: keycloakTarget,
        changeOrigin: true,
        autoRewrite: true,
      },
      // O HTML de autenticação referencia CSS, imagens e fontes do tema por
      // /resources. Sem este proxy o login abre, mas o tema fica sem estilo.
      '/resources': {
        target: keycloakTarget,
        changeOrigin: true,
        autoRewrite: true,
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
  ],
})
