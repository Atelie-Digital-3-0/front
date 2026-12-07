// Funções puras de privacidade (LGPD) e normalização usadas pela telemetria do
// front. Sem dependência do SDK nem de import.meta para rodar no `node --test`.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const NUMERIC = /^\d+$/
// Identificadores opacos (hash, base64url, ULID...): longos e com ao menos um dígito.
const OPAQUE_ID = /^(?=.*\d)[A-Za-z0-9_-]{16,}$/

const BEARER = /bearer\s+[A-Za-z0-9\-._~+/]+=*/gi
const JWT = /eyJ[\w-]+\.[\w-]+\.[\w-]*/g
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g
// CNPJ antes do CPF: o padrão do CPF casaria parte de um CNPJ.
const CNPJ = /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g
const CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g
// Valor de query string em qualquer URL do payload: mantém a chave, remove o valor.
// Cobre code/state do callback OIDC, termos de busca e tokens.
const QUERY_VALUE = /([?&][\w.\-[\]]+=)[^&"#\s\\]*/g

/** Remove PII e segredos de um texto livre. */
export function scrubText(text: string): string {
  return text
    .replace(BEARER, 'Bearer [redacted]')
    .replace(JWT, '[jwt]')
    .replace(EMAIL, '[email]')
    .replace(CNPJ, '[cnpj]')
    .replace(CPF, '[cpf]')
    .replace(QUERY_VALUE, '$1[redacted]')
}

/**
 * Converte um caminho concreto no seu modelo de rota, sem identificadores:
 * `/product/3f2a…` → `/product/:id`. Mantém baixa cardinalidade para agrupar
 * métricas e nunca expõe IDs de pedido/checkout como dimensão.
 */
export function routeTemplate(pathname: string): string {
  const path = pathname.split(/[?#]/, 1)[0] ?? '/'
  const segments = path.split('/').map(segment => {
    if (!segment) return segment
    let decoded = segment
    try { decoded = decodeURIComponent(segment) } catch { /* mantém o segmento cru */ }
    if (UUID.test(decoded) || NUMERIC.test(decoded) || OPAQUE_ID.test(decoded)) return ':id'
    return segment
  })
  const normalized = segments.join('/').replace(/\/+$/, '')
  return normalized || '/'
}

/** URL sem query string nem fragmento (origin + path). */
export function stripQuery(url: string): string {
  return url.split(/[?#]/, 1)[0] ?? url
}

// Número decimal serializado como texto (ex.: duração "50.30000000000001", que o
// próprio SDK do Faro gera). Os 14 dígitos após o ponto casam o padrão de CNPJ
// aqui e na redação do Alloy, e o valor mascarado quebra o `unwrap` no Loki.
// Arredondar para 3 casas elimina a sequência longa de dígitos na origem.
const DECIMAL_TEXT = /^-?\d+\.\d+(e[+-]?\d+)?$/i

function roundDecimal(text: string): string {
  const value = Number(text)
  return Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : text
}

function scrubValue(value: unknown, seen: WeakSet<object>): unknown {
  if (typeof value === 'string') return DECIMAL_TEXT.test(value) ? roundDecimal(value) : scrubText(value)
  if (value === null || typeof value !== 'object') return value
  if (seen.has(value)) throw new TypeError('estrutura circular')
  seen.add(value)
  const result: unknown = Array.isArray(value)
    ? value.map(entry => scrubValue(entry, seen))
    : Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, scrubValue(entry, seen)]))
  seen.delete(value)
  return result
}

type PageMeta = { meta?: { page?: { url?: string } } }

/**
 * Hook `beforeSend` do Faro: redige PII em todo valor textual do item (chaves e
 * números ficam intactos) e grava a URL da página sem query string. Devolve
 * `null` (item descartado) se a estrutura não puder ser percorrida.
 */
export function scrubTelemetryItem<T>(item: T): T | null {
  try {
    const clean = scrubValue(item, new WeakSet()) as T & PageMeta
    const page = clean?.meta?.page
    if (page && typeof page.url === 'string') page.url = stripQuery(page.url)
    return clean
  } catch {
    return null
  }
}

/** Perfil de baixa cardinalidade a partir dos papéis do token (nunca o usuário). */
export function audienceFromRoles(roles: readonly string[] | null | undefined): 'anonymous' | 'customer' | 'artisan' {
  if (!roles) return 'anonymous'
  return roles.includes('ARTISAN') ? 'artisan' : 'customer'
}

/** Classe do status HTTP; 0 = falha de rede/CORS (sem resposta). */
export function statusClass(status: number): string {
  if (status <= 0) return 'network_error'
  return `${Math.floor(status / 100)}xx`
}
