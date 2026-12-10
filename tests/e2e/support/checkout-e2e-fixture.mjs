import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { loadEnvFile } from 'node:process'
import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const servicesRoot = resolve(frontRoot, '..')
const backendEnvPath = resolve(servicesRoot, 'Atelie-Digital/.env')
const fixtureMarker = 'e2e-checkout-fixture'
if (existsSync(backendEnvPath)) loadEnvFile(backendEnvPath)

function composeFileArgs() {
  const files = process.env.E2E_CHECKOUT_COMPOSE_FILES
    ? process.env.E2E_CHECKOUT_COMPOSE_FILES.split(',')
    : ['compose-geral.yml', 'compose.checkout-e2e.yaml']
  return files.flatMap((file) => ['-f', resolve(servicesRoot, file.trim())])
}

function localOrigin(value, name) {
  const url = new URL(value)
  if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
    throw new Error(`${name} must point to a loopback service.`)
  }
  return url.origin
}

async function keycloakRequest(url, token, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  const body = await response.text()
  if (!response.ok) throw new Error(`Local Keycloak Admin API returned HTTP ${response.status}.`)
  return { response, body: body ? JSON.parse(body) : null }
}

async function adminSession() {
  const keycloakUrl = localOrigin(process.env.KEYCLOAK_BASE_URL || 'http://localhost:8180', 'KEYCLOAK_BASE_URL')
  const form = new URLSearchParams({
    grant_type: 'password', client_id: 'admin-cli',
    username: process.env.KEYCLOAK_ADMIN || 'admin',
    password: process.env.KEYCLOAK_ADMIN_PASSWORD || 'admin',
  })
  const { body } = await keycloakRequest(
    `${keycloakUrl}/realms/master/protocol/openid-connect/token`, null,
    { method: 'POST', body: form, headers: { 'content-type': 'application/x-www-form-urlencoded' } },
  )
  return { keycloakUrl, realm: process.env.KEYCLOAK_REALM || 'atelie', token: body.access_token }
}

function psql(sql) {
  return execFileSync('docker', [
    'compose', ...composeFileArgs(),
    'exec', '-T', 'postgres-checkout-e2e', 'psql',
    '-v', 'ON_ERROR_STOP=1', '-U', 'e2e', '-d', 'atelie_e2e', '-At', '-c', sql,
  ], { cwd: servicesRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}

export async function createCheckoutE2EFixture() {
  const { keycloakUrl, realm, token } = await adminSession()
  const suffix = randomBytes(6).toString('hex')
  const email = `cliente-${fixtureMarker}-${suffix}@atelie.test`
  const password = randomBytes(24).toString('base64url')
  const realmPath = `/admin/realms/${encodeURIComponent(realm)}`
  const { response } = await keycloakRequest(`${keycloakUrl}${realmPath}/users`, token, {
    method: 'POST',
    body: JSON.stringify({
      username: email, email, enabled: true, emailVerified: true,
      firstName: 'Cliente', lastName: 'E2E', attributes: { e2eManaged: ['true'] },
    }),
  })
  const userId = response.headers.get('location')?.split('/').filter(Boolean).at(-1)
  if (!userId || !/^[0-9a-f-]{36}$/i.test(userId)) {
    throw new Error('Local Keycloak did not return a generated user ID.')
  }

  try {
    await keycloakRequest(`${keycloakUrl}${realmPath}/users/${userId}/reset-password`, token, {
      method: 'PUT', body: JSON.stringify({ type: 'password', value: password, temporary: false }),
    })
    const { body: role } = await keycloakRequest(`${keycloakUrl}${realmPath}/roles/CLIENT`, token)
    await keycloakRequest(`${keycloakUrl}${realmPath}/users/${userId}/role-mappings/realm`, token, {
      method: 'POST', body: JSON.stringify([role]),
    })

    const storeId = randomUUID()
    const artisanId = randomUUID()
    const storeAddressId = randomUUID()
    const subAccountId = randomUUID()
    const subAccountCorrelationId = randomUUID()
    const productId = randomUUID()
    const variationId = randomUUID()
    psql(`
      BEGIN;
      INSERT INTO store.store_addresses
        (id, street, address_number, neighborhood, city, state, zip_code, complement)
      VALUES ('${storeAddressId}', 'Rua da Loja E2E', '15', 'Sé', 'São Paulo', 'SP', '01001000', NULL);
      INSERT INTO store.stores
        (id, artisan_id, category_id, address_id, name, phone, email, description)
      VALUES ('${storeId}', '${artisanId}', '11111111-1111-4111-8111-111111111101',
        '${storeAddressId}', 'Loja E2E ${suffix}', '(11) 99999-0000',
        'loja-${suffix}@atelie.test', 'Loja isolada de checkout E2E');
      INSERT INTO accounts.sub_accounts
        (id, store_id, provider_external_id, correlation_id, status, created_at)
      VALUES ('${subAccountId}', '${storeId}', 'sacc_e2e_${suffix}', '${subAccountCorrelationId}', 'ACTIVE', now());
      INSERT INTO product.products (id, store_id, name, description)
      VALUES ('${productId}', '${storeId}', 'Produto Checkout E2E ${suffix}', 'Produto de fixture isolada.');
      INSERT INTO product.product_variations
        (id, product_id, price, weight, length, width, height, sku, stock, color, size, is_primary)
      VALUES ('${variationId}', '${productId}', 24.90, 0.250, 10, 10, 10,
        'CHECKOUT-E2E-${suffix}', 5, 'Natural', 'Único', true);
      COMMIT;
    `)

    return {
      userId, email, username: email, password, realm, keycloakUrl,
      storeId, productId, variationId, productName: `Produto Checkout E2E ${suffix}`,
    }
  } catch (error) {
    await keycloakRequest(`${keycloakUrl}${realmPath}/users/${userId}`, token, { method: 'DELETE' })
    throw error
  }
}

export async function cleanupCheckoutE2EFixture(fixture) {
  if (!fixture) return
  if (!/^[0-9a-f-]{36}$/i.test(fixture.userId)
      || !fixture.email.includes(fixtureMarker)
      || !fixture.email.endsWith('@atelie.test')) {
    throw new Error('Refusing to delete a Keycloak account outside the generated checkout fixture.')
  }
  const { keycloakUrl, realm, token } = await adminSession()
  const realmPath = `/admin/realms/${encodeURIComponent(realm)}`
  const query = new URLSearchParams({ username: fixture.email, exact: 'true' })
  const { body: users } = await keycloakRequest(`${keycloakUrl}${realmPath}/users?${query}`, token)
  const user = users.find(candidate => candidate.id === fixture.userId
    && candidate.attributes?.e2eManaged?.includes('true'))
  if (user) {
    await keycloakRequest(`${keycloakUrl}${realmPath}/users/${fixture.userId}`, token, { method: 'DELETE' })
  }
}
