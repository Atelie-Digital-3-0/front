import test from 'node:test'
import assert from 'node:assert/strict'
import { OidcClient } from '../src/auth/oidc.ts'

function fixture(fetcher = async () => new Response(JSON.stringify({ access_token: 'access', refresh_token: 'refresh', expires_in: 300 }), { status: 200 })) {
  const values = new Map()
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }
  const urls = []
  const client = new OidcClient({ baseUrl: 'https://id.example.test', realm: 'atelie', clientId: 'atelie-web', redirectUri: 'https://web.example.test/auth/callback' }, storage, url => urls.push(url), fetcher)
  return { client, storage, urls }
}

test('gera fluxo PKCE S256 com estado e destino interno', async () => {
  const { client, urls } = fixture()
  await client.login('/orders/list', 'google')
  const url = new URL(urls[0])
  assert.equal(url.pathname, '/realms/atelie/protocol/openid-connect/auth')
  assert.equal(url.searchParams.get('response_type'), 'code')
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
  assert.equal(url.searchParams.get('kc_idp_hint'), 'google')
  assert.ok(url.searchParams.get('state'))
  assert.ok(url.searchParams.get('code_challenge'))
})

test('solicita nova autenticação antes de um saque', async () => {
  const { client, urls } = fixture()
  await client.login('/artisan/wallet', undefined, 'login')
  const url = new URL(urls[0])
  assert.equal(url.searchParams.get('prompt'), 'login')
  assert.equal(url.searchParams.get('max_age'), '0')
})

test('logout invalida o token e retorna à origem a partir de rota interna', async () => {
  const previousWindow = globalThis.window
  globalThis.window = { location: { origin: 'https://web.example.test', pathname: '/artisan/orders' } }
  try {
    const { client, urls } = fixture(async () => new Response(JSON.stringify({
      access_token: 'access', refresh_token: 'refresh', id_token: 'id-token', expires_in: 300,
    }), { status: 200 }))
    await client.login('/artisan/orders')
    const state = new URL(urls[0]).searchParams.get('state')
    await client.callback(`https://web.example.test/auth/callback?code=x&state=${state}`)
    assert.equal(client.token, 'access')
    client.logout()
    assert.equal(client.token, null)
    const logoutUrl = new URL(urls.at(-1))
    assert.equal(logoutUrl.pathname, '/realms/atelie/protocol/openid-connect/logout')
    assert.equal(logoutUrl.searchParams.get('post_logout_redirect_uri'), 'https://web.example.test/')
  } finally { globalThis.window = previousWindow }
})

test('ignora duas chamadas simultâneas de login para preservar o estado PKCE', async () => {
  const { client, storage, urls } = fixture()
  await Promise.all([client.login('/orders/list'), client.login('/orders/list')])
  assert.equal(urls.length, 1)
  assert.equal(JSON.parse(storage.getItem('atelie.oidc.transaction')).state,
    new URL(urls[0]).searchParams.get('state'))
})

test('rejeita callback com estado divergente antes de trocar código', async () => {
  let called = false
  const { client } = fixture(async () => { called = true; return new Response(null) })
  await client.login('/')
  await assert.rejects(() => client.callback('https://web.example.test/auth/callback?code=x&state=wrong'), /estado/)
  assert.equal(called, false)
})

test('troca código sem client secret e recupera destino autorizado', async () => {
  let body
  const { client, storage, urls } = fixture(async (_url, init) => {
    body = init.body
    return new Response(JSON.stringify({ access_token: 'access', refresh_token: 'refresh', expires_in: 300 }), { status: 200 })
  })
  await client.login('https://evil.example')
  const state = new URL(urls[0]).searchParams.get('state')
  const result = await client.callback(`https://web.example.test/auth/callback?code=x&state=${state}`)
  assert.equal(result.returnTo, '/')
  assert.equal(result.accessToken, 'access')
  assert.equal(body.get('grant_type'), 'authorization_code')
  assert.ok(body.get('code_verifier'))
  assert.equal(body.has('client_secret'), false)
  assert.equal(storage.getItem('atelie.oidc.transaction'), null)
})

test('callback sem transação local falha de forma identificável', async () => {
  const { client } = fixture()
  await assert.rejects(() => client.callback('https://web.example.test/auth/callback?code=x&state=y'), /Transação de autenticação ausente/)
})

test('falha na troca do código não cria sessão', async () => {
  const { client, urls } = fixture(async () => new Response(null, { status: 400 }))
  await client.login('/')
  const state = new URL(urls[0]).searchParams.get('state')
  await assert.rejects(() => client.callback(`https://web.example.test/auth/callback?code=x&state=${state}`), /estabelecer a sessão/)
  assert.equal(client.token, null)
})

test('callback ignora token sem validade positiva', async () => {
  const { client, urls } = fixture(async () => new Response(JSON.stringify({
    access_token: 'access', refresh_token: 'refresh', expires_in: 0,
  }), { status: 200 }))
  await client.login('/')
  const state = new URL(urls[0]).searchParams.get('state')
  await assert.rejects(() => client.callback(`https://web.example.test/auth/callback?code=x&state=${state}`), /inválida/)
  assert.equal(client.token, null)
})

test('vincula o transporte ao contexto global exigido pelo fetch do navegador', async () => {
  let receivedThis
  const { client, urls } = fixture(async function () {
    receivedThis = this
    return new Response(JSON.stringify({ access_token: 'access', expires_in: 300 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })

  await client.login('/')
  const state = new URL(urls[0]).searchParams.get('state')
  await client.callback(`https://web.example.test/auth/callback?code=x&state=${state}`)

  assert.equal(receivedThis, globalThis)
})
