import test from 'node:test'
import assert from 'node:assert/strict'
import {
  audienceFromRoles, routeTemplate, scrubTelemetryItem, scrubText, statusClass, stripQuery,
} from '../src/observability/privacy.ts'
import { ApiClient } from '../src/services/api.ts'

test('routeTemplate troca UUIDs, números e IDs opacos por :id', () => {
  assert.equal(routeTemplate('/product/3f2a9c1e-7b4d-4e2a-9f10-0a1b2c3d4e5f'), '/product/:id')
  assert.equal(routeTemplate('/orders/12345'), '/orders/:id')
  assert.equal(routeTemplate('/checkout/success/01HZX3K9Q7M2V8N4B6C1D5E0FG'), '/checkout/success/:id')
  assert.equal(routeTemplate('/artisan/products/edit/3f2a9c1e-7b4d-4e2a-9f10-0a1b2c3d4e5f'), '/artisan/products/edit/:id')
  assert.equal(
    routeTemplate('/api/products/3f2a9c1e-7b4d-4e2a-9f10-0a1b2c3d4e5f/variations/42/images/99'),
    '/api/products/:id/variations/:id/images/:id',
  )
})

test('routeTemplate preserva rotas estáticas e descarta query/fragmento/barra final', () => {
  assert.equal(routeTemplate('/'), '/')
  assert.equal(routeTemplate(''), '/')
  assert.equal(routeTemplate('/checkout/shipping/'), '/checkout/shipping')
  assert.equal(routeTemplate('/search?q=vaso&categoryId=7'), '/search')
  assert.equal(routeTemplate('/profile/change-artisan#topo'), '/profile/change-artisan')
  // Palavras longas sem dígito não são IDs.
  assert.equal(routeTemplate('/api/accounts/me/subaccounts'), '/api/accounts/me/subaccounts')
})

test('scrubText remove CPF, CNPJ, e-mail, Bearer, JWT e valores de query string', () => {
  const jwt = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJh'
  const raw = `cpf 123.456.789-09 cnpj 12.345.678/0001-95 maria@example.com Bearer abc.def ${jwt} /auth/callback?state=s3cr3t&code=xyz`
  const clean = scrubText(raw)
  assert.ok(!clean.includes('123.456.789-09'))
  assert.ok(!clean.includes('12.345.678/0001-95'))
  assert.ok(!clean.includes('maria@example.com'))
  assert.ok(!clean.includes('abc.def'))
  assert.ok(!clean.includes(jwt))
  assert.ok(!clean.includes('s3cr3t') && !clean.includes('xyz'))
  assert.match(clean, /\[cpf\]/)
  assert.match(clean, /\[cnpj\]/)
  assert.match(clean, /\?state=\[redacted\]&code=\[redacted\]/)
})

test('scrubTelemetryItem redige o item inteiro e tira a query da URL da página', () => {
  const item = {
    type: 'exception',
    payload: { value: 'Falha para 123.456.789-09', context: { email: 'joao@example.com' } },
    meta: { page: { url: 'http://localhost:5173/auth/callback?state=abc&code=def', id: 'p1' } },
  }
  const clean = scrubTelemetryItem(item)
  assert.equal(clean.meta.page.url, 'http://localhost:5173/auth/callback')
  assert.equal(clean.payload.value, 'Falha para [cpf]')
  assert.equal(clean.payload.context.email, '[email]')
  // Não muta o original.
  assert.equal(item.payload.value, 'Falha para 123.456.789-09')
})

test('scrubTelemetryItem arredonda decimais em texto e não mascara números', () => {
  // Regressão: "50.30000000000001" tem 14 dígitos após o ponto e casava o padrão
  // de CNPJ (aqui e no Alloy), virando "50.[cnpj]" e quebrando o `unwrap` no Loki.
  const clean = scrubTelemetryItem({
    payload: { attributes: { duration: '50.30000000000001', small: '0.0001234', ns: 12300000000, cpf: '12345678901' } },
  })
  assert.equal(clean.payload.attributes.duration, '50.3')
  assert.equal(clean.payload.attributes.small, '0')
  assert.equal(clean.payload.attributes.ns, 12300000000)
  assert.equal(clean.payload.attributes.cpf, '[cpf]')
})

test('scrubTelemetryItem descarta itens não serializáveis em vez de lançar', () => {
  const circular = {}
  circular.self = circular
  assert.equal(scrubTelemetryItem(circular), null)
})

test('helpers de baixa cardinalidade', () => {
  assert.equal(stripQuery('https://x.test/a/b?c=1#d'), 'https://x.test/a/b')
  assert.equal(audienceFromRoles(null), 'anonymous')
  assert.equal(audienceFromRoles(['USER']), 'customer')
  assert.equal(audienceFromRoles(['USER', 'ARTISAN']), 'artisan')
  assert.equal(statusClass(0), 'network_error')
  assert.equal(statusClass(204), '2xx')
  assert.equal(statusClass(503), '5xx')
})

test('ApiClient informa método, pathname sem query, status e duração ao observador', async () => {
  const seen = []
  const client = new ApiClient('https://api.example.test', () => null, async () =>
    new Response(JSON.stringify({ message: 'x' }), { status: 404, headers: { 'Content-Type': 'application/json' } }),
  info => seen.push(info))
  await assert.rejects(() => client.get('/api/products/abc?name=vaso'))
  assert.equal(seen.length, 1)
  assert.equal(seen[0].method, 'GET')
  assert.equal(seen[0].path, '/api/products/abc')
  assert.equal(seen[0].status, 404)
  assert.ok(seen[0].durationMs >= 0)
})

test('ApiClient reporta status 0 em falha de rede e preserva o erro original', async () => {
  const seen = []
  const client = new ApiClient('https://api.example.test', () => null, async () => {
    throw new TypeError('Failed to fetch')
  }, info => seen.push(info))
  await assert.rejects(() => client.post('/api/carts/items', {}), /Failed to fetch/)
  assert.deepEqual(seen.map(info => [info.method, info.path, info.status]), [['POST', '/api/carts/items', 0]])
})

test('observador com erro nunca quebra a requisição', async () => {
  const client = new ApiClient('https://api.example.test', () => null, async () =>
    new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  () => { throw new Error('telemetria quebrada') })
  assert.deepEqual(await client.get('/api/health'), { ok: true })
})
