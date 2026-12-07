import test from 'node:test'
import assert from 'node:assert/strict'
import { ApiClient, ApiError } from '../src/services/api.ts'

test('anexa Bearer apenas à origem configurada e lê resposta JSON', async () => {
  const requests = []
  const client = new ApiClient('https://api.example.test', () => 'segredo', async (input, init) => {
    requests.push({ input, init })
    return new Response(JSON.stringify({ total_items: 1 }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
  assert.deepEqual(await client.get('/api/carts'), { total_items: 1 })
  assert.equal(requests[0].input, 'https://api.example.test/api/carts')
  assert.equal(new Headers(requests[0].init.headers).get('Authorization'), 'Bearer segredo')
  await assert.rejects(() => client.get('https://evil.example/api/carts'), /origem/)
  assert.equal(requests.length, 1)
})

test('204 não tenta ler JSON e 202 preserva estado de processamento', async () => {
  const client = new ApiClient('https://api.example.test', () => null, async () => new Response(null, { status: 204 }))
  assert.equal(await client.delete('/api/carts'), undefined)
  const pending = new ApiClient('https://api.example.test', () => null, async () =>
    new Response(JSON.stringify({ payment_status: 'CREATING' }), { status: 202, headers: { 'Content-Type': 'application/json' } }))
  assert.deepEqual(await pending.postResult('/api/orders/checkouts', {}), {
    status: 202, data: { payment_status: 'CREATING' }, traceId: null,
  })
})

test('erro preserva status, mensagem e trace ID sem vazar payload', async () => {
  const client = new ApiClient('https://api.example.test', () => null, async () =>
    new Response(JSON.stringify({ status: 403, message: 'ACCOUNT_INCOMPLETE', path: '/api/carts' }), {
      status: 403, headers: { 'Content-Type': 'application/json', 'X-Trace-Id': 'trace-1' },
    }))
  await assert.rejects(() => client.get('/api/carts'), error => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.status, 403)
    assert.equal(error.message, 'ACCOUNT_INCOMPLETE')
    assert.equal(error.traceId, 'trace-1')
    return true
  })
})

test('403 de cadastro incompleto avisa a interface para redirecionar', async () => {
  const previousWindow = globalThis.window
  const browser = new EventTarget()
  globalThis.window = browser
  let notices = 0
  browser.addEventListener('atelie:account-incomplete', () => { notices += 1 })
  try {
    const client = new ApiClient('https://api.example.test', () => 'token', async () =>
      new Response(JSON.stringify({ message: 'ACCOUNT_INCOMPLETE' }), {
        status: 403, headers: { 'Content-Type': 'application/json' },
      }))
    await assert.rejects(() => client.post('/api/favorites/example'), error => error instanceof ApiError && error.status === 403)
    assert.equal(notices, 1)
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  }
})

test('mapeia conflitos para português e mantém detalhe técnico apenas no erro', async () => {
  const client = new ApiClient('https://api.example.test', () => null, async () =>
    new Response(JSON.stringify({ message: 'Email is already registered' }), {
      status: 409, headers: { 'Content-Type': 'application/json' },
    }))
  await assert.rejects(() => client.post('/api/accounts', {}), error => {
    assert.equal(error.message, 'Este e-mail já está em uso.')
    assert.equal(error.rawMessage, 'Email is already registered')
    return true
  })
})

test('vincula o transporte ao contexto global exigido pelo fetch do navegador', async () => {
  let receivedThis
  const client = new ApiClient('https://api.example.test', () => null, async function () {
    receivedThis = this
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })

  await client.get('/api/health')

  assert.equal(receivedThis, globalThis)
})
