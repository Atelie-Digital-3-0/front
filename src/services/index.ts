import { ApiClient } from './api'
import { trackApiRequest } from '../observability/telemetry'

let accessToken: string | null = null

export function setApiAccessToken(token: string | null) {
  accessToken = token
}

// fetch resolvido a cada chamada (não capturado na carga do módulo): o tracing
// do Faro substitui window.fetch depois, para criar spans e propagar traceparent.
const lazyFetch: typeof fetch = (input, init) => globalThis.fetch(input, init)

export const api = new ApiClient(
  import.meta.env.VITE_API_BASE_URL || window.location.origin,
  () => accessToken,
  lazyFetch,
  trackApiRequest,
)
