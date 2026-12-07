// Fachada de telemetria do front. Todas as funções viram no-op quando o Faro
// não foi inicializado (VITE_OBS_FARO_URL vazio, testes, SSR), e nunca lançam:
// telemetria não pode quebrar a jornada do usuário.
import { faro } from '@grafana/faro-web-sdk'
import { audienceFromRoles, routeTemplate, statusClass } from './privacy'

/** Domínio dos eventos de negócio; filtra no Loki com `event_domain=atelie`. */
export const EVENT_DOMAIN = 'atelie'

/**
 * Catálogo fechado de eventos de negócio. Atributos aceitos são de baixa
 * cardinalidade (sem IDs, nomes, e-mails ou valores livres digitados).
 */
export type BusinessEvent =
  | 'product_viewed'
  | 'search_performed'
  | 'cart_item_added'
  | 'cart_item_removed'
  | 'checkout_started'
  | 'checkout_created'
  | 'payment_status_changed'
  | 'favorite_added'
  | 'favorite_removed'
  | 'review_submitted'
  | 'login_started'
  | 'login_completed'
  | 'login_failed'
  | 'signup_started'
  | 'logout'
  | 'artisan_product_created'
  | 'artisan_product_updated'
  | 'artisan_store_created'

export type EventAttributes = Record<string, string | number | boolean | null | undefined>

function enabled(): boolean {
  return Boolean(faro.api)
}

function stringify(attributes: EventAttributes = {}): Record<string, string> {
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(attributes)) {
    if (value === undefined || value === null) continue
    result[key] = String(value)
  }
  return result
}

/** Registra um evento de negócio (funil, conversão, uso de features). */
export function trackEvent(name: BusinessEvent, attributes?: EventAttributes): void {
  if (!enabled()) return
  try {
    faro.api.pushEvent(name, stringify(attributes), EVENT_DOMAIN)
  } catch { /* telemetria nunca interrompe a aplicação */ }
}

/**
 * Registra o evento quando a promessa resolve (ação concluída) e devolve a
 * mesma promessa. Falhas já aparecem como `api_request` com status de erro.
 */
export function trackOnSuccess<T>(
  promise: Promise<T>,
  name: BusinessEvent,
  attributes?: EventAttributes | ((result: T) => EventAttributes),
): Promise<T> {
  return promise.then(result => {
    trackEvent(name, typeof attributes === 'function' ? attributes(result) : attributes)
    return result
  })
}

export type ApiRequestInfo = { method: string; path: string; status: number; durationMs: number }

/**
 * Chamada à API vista pelo browser: rota normalizada, status e duração.
 * Alimenta a seção "API vista pelo usuário" do dashboard 11.
 */
export function trackApiRequest({ method, path, status, durationMs }: ApiRequestInfo): void {
  if (!enabled()) return
  try {
    faro.api.pushEvent('api_request', {
      method: method.toUpperCase(),
      route: routeTemplate(path),
      status: String(status),
      status_class: statusClass(status),
      duration_ms: String(Math.round(durationMs)),
    }, 'api')
  } catch { /* telemetria nunca interrompe a aplicação */ }
}

/** Define a "view" corrente (rota normalizada) — vira `view_name` em todos os sinais. */
export function setView(pathname: string): void {
  if (!enabled()) return
  try {
    const name = routeTemplate(pathname)
    if (faro.api.getView()?.name !== name) faro.api.setView({ name })
  } catch { /* telemetria nunca interrompe a aplicação */ }
}

/**
 * Registra só o perfil (anonymous/customer/artisan), nunca id, nome ou e-mail.
 * Vira `user_attr_audience` nos sinais.
 */
export function setAudience(roles: readonly string[] | null | undefined): void {
  if (!enabled()) return
  try {
    faro.api.setUser({ attributes: { audience: audienceFromRoles(roles) } })
  } catch { /* telemetria nunca interrompe a aplicação */ }
}

/** Erro tratado que merece aparecer como exceção (ex.: ErrorBoundary). */
export function reportError(error: unknown, context?: EventAttributes): void {
  if (!enabled()) return
  try {
    const value = error instanceof Error ? error : new Error(String(error))
    faro.api.pushError(value, { context: stringify(context) })
  } catch { /* telemetria nunca interrompe a aplicação */ }
}
