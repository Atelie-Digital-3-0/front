function publicMessage(status: number, raw: string): string {
  if (status === 403 && raw === 'ACCOUNT_INCOMPLETE') return raw
  const message = raw.toLowerCase()
  if (status === 409) {
    if (message.includes('cpf') && message.includes('email')) return 'Este CPF ou e-mail já está cadastrado.'
    if (message.includes('email')) return 'Este e-mail já está em uso.'
    if (message.includes('cpf')) return 'Este CPF já está cadastrado.'
    return 'Estes dados já estão cadastrados ou foram alterados. Confira e tente novamente.'
  }
  if (status === 400 || status === 422) return 'Confira os dados informados e tente novamente.'
  if (status === 401) return 'Sua sessão expirou. Entre novamente para continuar.'
  if (status === 403) return 'Você não tem permissão para realizar esta ação.'
  if (status === 404) return 'Não encontramos as informações solicitadas.'
  if (status === 429) return 'Muitas tentativas. Aguarde um instante e tente novamente.'
  if (status >= 500) return 'O serviço está temporariamente indisponível. Tente novamente em instantes.'
  return raw
}

export class ApiError extends Error {
  readonly status: number
  readonly traceId: string | null
  readonly rawMessage: string
  constructor(
    status: number,
    message: string,
    traceId: string | null,
  ) {
    super(publicMessage(status, message))
    this.name = 'ApiError'
    this.status = status
    this.traceId = traceId
    this.rawMessage = message
  }
}

export type ApiResult<T> = { status: number; data: T; traceId: string | null }

/**
 * Observador de cada requisição (telemetria). `status` 0 = falha de rede/CORS.
 * `path` é só o pathname, sem query string.
 */
export type ApiRequestObserver = (info: { method: string; path: string; status: number; durationMs: number }) => void

export class ApiClient {
  private readonly origin: string
  private readonly base: string
  private readonly token: () => string | null
  private readonly transport: typeof fetch
  private readonly observer?: ApiRequestObserver

  constructor(
    baseUrl: string,
    token: () => string | null,
    transport: typeof fetch = fetch,
    observer?: ApiRequestObserver,
  ) {
    const url = new URL(baseUrl)
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Origem da API inválida')
    this.origin = url.origin
    this.base = url.href.replace(/\/+$/, '')
    this.token = token
    this.transport = transport.bind(globalThis)
    this.observer = observer
  }

  private observe(method: string, url: string, status: number, startedAt: number) {
    if (!this.observer) return
    try {
      this.observer({ method, path: new URL(url).pathname, status, durationMs: performance.now() - startedAt })
    } catch { /* telemetria nunca interrompe a requisição */ }
  }

  private url(path: string): string {
    const target = new URL(path, `${this.base}/`)
    if (target.origin !== this.origin || !target.pathname.startsWith('/api/')) {
      throw new Error('Requisição bloqueada: origem ou rota da API não autorizada')
    }
    return target.href
  }

  async requestResult<T>(method: string, path: string, body?: unknown, extraHeaders?: HeadersInit): Promise<ApiResult<T>> {
    const headers = new Headers(extraHeaders)
    const accessToken = this.token()
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
    let payload: BodyInit | undefined
    if (body instanceof FormData) {
      payload = body
    } else if (body !== undefined) {
      headers.set('Content-Type', 'application/json')
      payload = JSON.stringify(body)
    }
    const target = this.url(path)
    const startedAt = performance.now()
    let response: Response
    try {
      response = await this.transport(target, { method, headers, body: payload })
    } catch (error) {
      this.observe(method, target, 0, startedAt)
      throw error
    }
    this.observe(method, target, response.status, startedAt)
    const traceId = response.headers.get('X-Trace-Id')
    const hasBody = response.status !== 204 && response.status !== 205
    const isJson = response.headers.get('Content-Type')?.includes('application/json')
    const data = hasBody ? (isJson ? await response.json() : await response.text()) : undefined
    if (!response.ok) {
      const message = typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string'
        ? data.message
        : `Falha na requisição (${response.status})`
      throw new ApiError(response.status, message, traceId)
    }
    return { status: response.status, data: data as T, traceId }
  }

  async get<T>(path: string): Promise<T> { return (await this.requestResult<T>('GET', path)).data }
  async post<T>(path: string, body?: unknown, headers?: HeadersInit): Promise<T> {
    return (await this.postResult<T>(path, body, headers)).data
  }
  async postResult<T>(path: string, body?: unknown, headers?: HeadersInit): Promise<ApiResult<T>> {
    return this.requestResult<T>('POST', path, body, headers)
  }
  async put<T>(path: string, body: unknown): Promise<T> { return (await this.requestResult<T>('PUT', path, body)).data }
  async patch<T>(path: string, body: unknown): Promise<T> { return (await this.requestResult<T>('PATCH', path, body)).data }
  async delete(path: string): Promise<void> { await this.requestResult<void>('DELETE', path) }
}
