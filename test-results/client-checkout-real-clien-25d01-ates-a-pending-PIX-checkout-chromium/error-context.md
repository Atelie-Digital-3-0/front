# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: client-checkout-real.spec.mjs >> client adds a real product to cart, gets a real quote, and creates a pending PIX checkout
- Location: tests/e2e/client-checkout-real.spec.mjs:29:1

# Error details

```
Error: Command failed: docker compose -f /home/aroldo/Área de trabalho/Deploy/compose-geral.yml -f /home/aroldo/Área de trabalho/Deploy/compose.checkout-e2e.yaml exec -T postgres-checkout-e2e psql -v ON_ERROR_STOP=1 -U e2e -d atelie_e2e -At -c 
      BEGIN;
      INSERT INTO store.store_addresses
        (id, street, address_number, neighborhood, city, state, zip_code, complement)
      VALUES ('870a13fa-1fe4-4c93-88eb-cf6bbe0555ba', 'Rua da Loja E2E', '15', 'Sé', 'São Paulo', 'SP', '01001000', NULL);
      INSERT INTO store.stores
        (id, artisan_id, category_id, address_id, name, phone, email, description)
      VALUES ('d063bc3d-bfaa-4183-a42a-5b0d69dd7459', 'd0f74140-2aeb-40f5-9e2e-598ee1f30d20', '11111111-1111-4111-8111-111111111101',
        '870a13fa-1fe4-4c93-88eb-cf6bbe0555ba', 'Loja E2E 6223a3a2f110', '(11) 99999-0000',
        'loja-6223a3a2f110@atelie.test', 'Loja isolada de checkout E2E');
      INSERT INTO accounts.sub_accounts
        (id, store_id, provider_external_id, correlation_id, status, created_at)
      VALUES ('82158e47-6041-4a8f-b838-31fc82db0d5e', 'd063bc3d-bfaa-4183-a42a-5b0d69dd7459', 'sacc_e2e_6223a3a2f110', '7bc025a5-9337-4052-ac69-5437c8f855f2', 'ACTIVE', now());
      INSERT INTO product.products (id, store_id, name, description)
      VALUES ('056b5b30-64d5-4bd1-8d46-3f8c8c3f3344', 'd063bc3d-bfaa-4183-a42a-5b0d69dd7459', 'Produto Checkout E2E 6223a3a2f110', 'Produto de fixture isolada.');
      INSERT INTO product.product_variations
        (id, product_id, price, weight, length, width, height, sku, stock, color, size, is_primary)
      VALUES ('f1b89d2c-e14e-4a0d-a68e-d7d1ae5f3d29', '056b5b30-64d5-4bd1-8d46-3f8c8c3f3344', 24.90, 0.250, 10, 10, 10,
        'CHECKOUT-E2E-6223a3a2f110', 5, 'Natural', 'Único', true);
      COMMIT;
    
compose file "/home/aroldo/Área de trabalho/Deploy/compose-geral.yml" is invalid: open /home/aroldo/Área de trabalho/Deploy/compose-geral.yml: no such file or directory

```

# Test source

```ts
  1   | import { randomBytes, randomUUID } from 'node:crypto'
  2   | import { existsSync } from 'node:fs'
  3   | import { loadEnvFile } from 'node:process'
  4   | import { execFileSync } from 'node:child_process'
  5   | import { dirname, resolve } from 'node:path'
  6   | import { fileURLToPath } from 'node:url'
  7   | 
  8   | const frontRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
  9   | const servicesRoot = resolve(frontRoot, '..')
  10  | const backendEnvPath = resolve(servicesRoot, 'Atelie-Digital/.env')
  11  | const fixtureMarker = 'e2e-checkout-fixture'
  12  | if (existsSync(backendEnvPath)) loadEnvFile(backendEnvPath)
  13  | 
  14  | function composeFileArgs() {
  15  |   const files = process.env.E2E_CHECKOUT_COMPOSE_FILES
  16  |     ? process.env.E2E_CHECKOUT_COMPOSE_FILES.split(',')
  17  |     : ['compose-geral.yml', 'compose.checkout-e2e.yaml']
  18  |   return files.flatMap((file) => ['-f', resolve(servicesRoot, file.trim())])
  19  | }
  20  | 
  21  | function localOrigin(value, name) {
  22  |   const url = new URL(value)
  23  |   if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
  24  |     throw new Error(`${name} must point to a loopback service.`)
  25  |   }
  26  |   return url.origin
  27  | }
  28  | 
  29  | async function keycloakRequest(url, token, options = {}) {
  30  |   const response = await fetch(url, {
  31  |     ...options,
  32  |     headers: {
  33  |       ...(options.body ? { 'content-type': 'application/json' } : {}),
  34  |       ...(token ? { authorization: `Bearer ${token}` } : {}),
  35  |       ...options.headers,
  36  |     },
  37  |   })
  38  |   const body = await response.text()
  39  |   if (!response.ok) throw new Error(`Local Keycloak Admin API returned HTTP ${response.status}.`)
  40  |   return { response, body: body ? JSON.parse(body) : null }
  41  | }
  42  | 
  43  | async function adminSession() {
  44  |   const keycloakUrl = localOrigin(process.env.KEYCLOAK_BASE_URL || 'http://localhost:8180', 'KEYCLOAK_BASE_URL')
  45  |   const form = new URLSearchParams({
  46  |     grant_type: 'password', client_id: 'admin-cli',
  47  |     username: process.env.KEYCLOAK_ADMIN || 'admin',
  48  |     password: process.env.KEYCLOAK_ADMIN_PASSWORD || 'admin',
  49  |   })
  50  |   const { body } = await keycloakRequest(
  51  |     `${keycloakUrl}/realms/master/protocol/openid-connect/token`, null,
  52  |     { method: 'POST', body: form, headers: { 'content-type': 'application/x-www-form-urlencoded' } },
  53  |   )
  54  |   return { keycloakUrl, realm: process.env.KEYCLOAK_REALM || 'atelie', token: body.access_token }
  55  | }
  56  | 
  57  | function psql(sql) {
> 58  |   return execFileSync('docker', [
      |          ^ Error: Command failed: docker compose -f /home/aroldo/Área de trabalho/Deploy/compose-geral.yml -f /home/aroldo/Área de trabalho/Deploy/compose.checkout-e2e.yaml exec -T postgres-checkout-e2e psql -v ON_ERROR_STOP=1 -U e2e -d atelie_e2e -At -c 
  59  |     'compose', ...composeFileArgs(),
  60  |     'exec', '-T', 'postgres-checkout-e2e', 'psql',
  61  |     '-v', 'ON_ERROR_STOP=1', '-U', 'e2e', '-d', 'atelie_e2e', '-At', '-c', sql,
  62  |   ], { cwd: servicesRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  63  | }
  64  | 
  65  | export async function createCheckoutE2EFixture() {
  66  |   const { keycloakUrl, realm, token } = await adminSession()
  67  |   const suffix = randomBytes(6).toString('hex')
  68  |   const email = `cliente-${fixtureMarker}-${suffix}@atelie.test`
  69  |   const password = randomBytes(24).toString('base64url')
  70  |   const realmPath = `/admin/realms/${encodeURIComponent(realm)}`
  71  |   const { response } = await keycloakRequest(`${keycloakUrl}${realmPath}/users`, token, {
  72  |     method: 'POST',
  73  |     body: JSON.stringify({
  74  |       username: email, email, enabled: true, emailVerified: true,
  75  |       firstName: 'Cliente', lastName: 'E2E', attributes: { e2eManaged: ['true'] },
  76  |     }),
  77  |   })
  78  |   const userId = response.headers.get('location')?.split('/').filter(Boolean).at(-1)
  79  |   if (!userId || !/^[0-9a-f-]{36}$/i.test(userId)) {
  80  |     throw new Error('Local Keycloak did not return a generated user ID.')
  81  |   }
  82  | 
  83  |   try {
  84  |     await keycloakRequest(`${keycloakUrl}${realmPath}/users/${userId}/reset-password`, token, {
  85  |       method: 'PUT', body: JSON.stringify({ type: 'password', value: password, temporary: false }),
  86  |     })
  87  |     const { body: role } = await keycloakRequest(`${keycloakUrl}${realmPath}/roles/CLIENT`, token)
  88  |     await keycloakRequest(`${keycloakUrl}${realmPath}/users/${userId}/role-mappings/realm`, token, {
  89  |       method: 'POST', body: JSON.stringify([role]),
  90  |     })
  91  | 
  92  |     const storeId = randomUUID()
  93  |     const artisanId = randomUUID()
  94  |     const storeAddressId = randomUUID()
  95  |     const subAccountId = randomUUID()
  96  |     const subAccountCorrelationId = randomUUID()
  97  |     const productId = randomUUID()
  98  |     const variationId = randomUUID()
  99  |     psql(`
  100 |       BEGIN;
  101 |       INSERT INTO store.store_addresses
  102 |         (id, street, address_number, neighborhood, city, state, zip_code, complement)
  103 |       VALUES ('${storeAddressId}', 'Rua da Loja E2E', '15', 'Sé', 'São Paulo', 'SP', '01001000', NULL);
  104 |       INSERT INTO store.stores
  105 |         (id, artisan_id, category_id, address_id, name, phone, email, description)
  106 |       VALUES ('${storeId}', '${artisanId}', '11111111-1111-4111-8111-111111111101',
  107 |         '${storeAddressId}', 'Loja E2E ${suffix}', '(11) 99999-0000',
  108 |         'loja-${suffix}@atelie.test', 'Loja isolada de checkout E2E');
  109 |       INSERT INTO accounts.sub_accounts
  110 |         (id, store_id, provider_external_id, correlation_id, status, created_at)
  111 |       VALUES ('${subAccountId}', '${storeId}', 'sacc_e2e_${suffix}', '${subAccountCorrelationId}', 'ACTIVE', now());
  112 |       INSERT INTO product.products (id, store_id, name, description)
  113 |       VALUES ('${productId}', '${storeId}', 'Produto Checkout E2E ${suffix}', 'Produto de fixture isolada.');
  114 |       INSERT INTO product.product_variations
  115 |         (id, product_id, price, weight, length, width, height, sku, stock, color, size, is_primary)
  116 |       VALUES ('${variationId}', '${productId}', 24.90, 0.250, 10, 10, 10,
  117 |         'CHECKOUT-E2E-${suffix}', 5, 'Natural', 'Único', true);
  118 |       COMMIT;
  119 |     `)
  120 | 
  121 |     return {
  122 |       userId, email, username: email, password, realm, keycloakUrl,
  123 |       storeId, productId, variationId, productName: `Produto Checkout E2E ${suffix}`,
  124 |     }
  125 |   } catch (error) {
  126 |     await keycloakRequest(`${keycloakUrl}${realmPath}/users/${userId}`, token, { method: 'DELETE' })
  127 |     throw error
  128 |   }
  129 | }
  130 | 
  131 | export async function cleanupCheckoutE2EFixture(fixture) {
  132 |   if (!fixture) return
  133 |   if (!/^[0-9a-f-]{36}$/i.test(fixture.userId)
  134 |       || !fixture.email.includes(fixtureMarker)
  135 |       || !fixture.email.endsWith('@atelie.test')) {
  136 |     throw new Error('Refusing to delete a Keycloak account outside the generated checkout fixture.')
  137 |   }
  138 |   const { keycloakUrl, realm, token } = await adminSession()
  139 |   const realmPath = `/admin/realms/${encodeURIComponent(realm)}`
  140 |   const query = new URLSearchParams({ username: fixture.email, exact: 'true' })
  141 |   const { body: users } = await keycloakRequest(`${keycloakUrl}${realmPath}/users?${query}`, token)
  142 |   const user = users.find(candidate => candidate.id === fixture.userId
  143 |     && candidate.attributes?.e2eManaged?.includes('true'))
  144 |   if (user) {
  145 |     await keycloakRequest(`${keycloakUrl}${realmPath}/users/${fixture.userId}`, token, { method: 'DELETE' })
  146 |   }
  147 | }
  148 | 
```