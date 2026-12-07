export type OidcConfig = { baseUrl: string; realm: string; clientId: string; redirectUri: string }
type TokenResponse = { access_token: string; refresh_token?: string; expires_in: number; id_token?: string }
type Transaction = { state: string; verifier: string; returnTo: string }

const TRANSACTION_KEY = 'atelie.oidc.transaction'

function randomBase64Url(bytes: number): string {
  const value = crypto.getRandomValues(new Uint8Array(bytes))
  return btoa(String.fromCharCode(...value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function safeReturnTo(path: string): string {
  return path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/auth/callback') ? path : '/'
}

export class OidcClient {
  private readonly config: OidcConfig
  private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  private readonly navigate: (url: string) => void
  private readonly transport: typeof fetch
  private accessToken: string | null = null
  private refreshToken: string | null = null
  private idToken: string | null = null
  private expiresAt = 0
  private refreshPromise: Promise<string | null> | null = null
  private loginPromise: Promise<void> | null = null

  constructor(
    config: OidcConfig,
    storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
    navigate: (url: string) => void,
    transport: typeof fetch = fetch,
  ) {
    this.config = config
    this.storage = storage
    this.navigate = navigate
    this.transport = transport.bind(globalThis)
  }

  private endpoint(path: string): string {
    const base = this.config.baseUrl.replace(/\/+$/, '')
    return `${base}/realms/${encodeURIComponent(this.config.realm)}/protocol/openid-connect/${path}`
  }

  login(returnTo = '/', idpHint?: string, prompt?: 'none' | 'login', action: 'auth' | 'registrations' = 'auth'): Promise<void> {
    if (this.loginPromise) return this.loginPromise
    this.loginPromise = this.startLogin(returnTo, idpHint, prompt, action).finally(() => { this.loginPromise = null })
    return this.loginPromise
  }

  private async startLogin(returnTo: string, idpHint?: string, prompt?: 'none' | 'login', action: 'auth' | 'registrations' = 'auth'): Promise<void> {
    const verifier = randomBase64Url(32)
    const state = randomBase64Url(24)
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
    const challenge = btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    this.storage.setItem(TRANSACTION_KEY, JSON.stringify({ state, verifier, returnTo: safeReturnTo(returnTo) }))
    const url = new URL(this.endpoint(action))
    url.searchParams.set('client_id', this.config.clientId)
    url.searchParams.set('redirect_uri', this.config.redirectUri)
    url.searchParams.set('response_type', 'code')
    url.searchParams.set('scope', 'openid profile email')
    url.searchParams.set('state', state)
    url.searchParams.set('code_challenge', challenge)
    url.searchParams.set('code_challenge_method', 'S256')
    if (idpHint) url.searchParams.set('kc_idp_hint', idpHint)
    if (prompt) url.searchParams.set('prompt', prompt)
    if (prompt === 'login') url.searchParams.set('max_age', '0')
    this.navigate(url.href)
  }

  async callback(callbackUrl: string): Promise<{ accessToken: string | null; returnTo: string; error?: string }> {
    const url = new URL(callbackUrl)
    const raw = this.storage.getItem(TRANSACTION_KEY)
    this.storage.removeItem(TRANSACTION_KEY)
    if (!raw) throw new Error('Transação de autenticação ausente')
    const transaction = JSON.parse(raw) as Transaction
    if (!url.searchParams.get('state') || url.searchParams.get('state') !== transaction.state) {
      throw new Error('Falha na validação do estado de autenticação')
    }
    const error = url.searchParams.get('error')
    if (error) {
      console.warn('[auth] Keycloak retornou erro no callback', { error })
      return { accessToken: null, returnTo: transaction.returnTo, error }
    }
    const code = url.searchParams.get('code')
    if (!code) throw new Error('Código de autenticação ausente')
    const body = new URLSearchParams({
      grant_type: 'authorization_code', client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri, code, code_verifier: transaction.verifier,
    })
    console.info('[auth] Código recebido; iniciando troca por token')
    await this.exchange(body)
    return { accessToken: this.accessToken, returnTo: transaction.returnTo }
  }

  private async exchange(body: URLSearchParams): Promise<void> {
    const grant = body.get('grant_type')
    let response: Response
    try {
      const transport = this.transport
      response = await transport(this.endpoint('token'), {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body,
      })
    } catch (cause) {
      console.warn('[auth] Falha de rede na troca de token', { grant })
      throw new Error('Não foi possível contatar o Keycloak para estabelecer a sessão.', { cause })
    }
    console.info('[auth] Resposta do token endpoint', { grant, status: response.status })
    if (!response.ok) throw new Error(`Não foi possível estabelecer a sessão (Keycloak HTTP ${response.status}).`)
    const tokens = await response.json() as TokenResponse
    if (!tokens.access_token || !Number.isFinite(tokens.expires_in) || tokens.expires_in <= 0) throw new Error('Resposta de sessão inválida')
    this.accessToken = tokens.access_token
    this.refreshToken = tokens.refresh_token ?? this.refreshToken
    this.idToken = tokens.id_token ?? this.idToken
    this.expiresAt = Date.now() + tokens.expires_in * 1000
    console.info('[auth] Token recebido e sessão atualizada', { grant, expiresIn: tokens.expires_in })
  }

  get token(): string | null { return this.accessToken }
  get expiry(): number { return this.expiresAt }

  async refresh(): Promise<string | null> {
    if (!this.refreshToken) return null
    if (this.refreshPromise) return this.refreshPromise
    this.refreshPromise = this.exchange(new URLSearchParams({
      grant_type: 'refresh_token', client_id: this.config.clientId, refresh_token: this.refreshToken,
    })).then(() => this.accessToken).finally(() => { this.refreshPromise = null })
    return this.refreshPromise
  }

  clear(): void {
    this.accessToken = null
    this.refreshToken = null
    this.idToken = null
    this.expiresAt = 0
    this.storage.removeItem(TRANSACTION_KEY)
  }

  logout(): void {
    const idToken = this.idToken
    this.clear()
    const url = new URL(this.endpoint('logout'))
    url.searchParams.set('client_id', this.config.clientId)
    url.searchParams.set('post_logout_redirect_uri', window.location.origin + '/')
    if (idToken) url.searchParams.set('id_token_hint', idToken)
    this.navigate(url.href)
  }
}
