import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { loadEnvFile } from 'node:process'
import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const servicesRoot = resolve(frontRoot, '..')
const backendRoot = resolve(servicesRoot, 'Atelie-Digital')
const backendEnvPath = resolve(backendRoot, '.env')
const usernamePrefix = 'cliente-e2e-loja-'

if (existsSync(backendEnvPath)) loadEnvFile(backendEnvPath)

function composeFile() {
  if (process.env.E2E_COMPOSE_FILE) return resolve(servicesRoot, process.env.E2E_COMPOSE_FILE)
  const legacy = resolve(servicesRoot, 'compose-geral.yml')
  return existsSync(legacy) ? legacy : resolve(backendRoot, 'compose.yaml')
}

function localUrl(value, name) {
  const parsed = new URL(value)
  if (!['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)) {
    throw new Error(`${name} must point to a local service; refusing to modify a remote environment.`)
  }
  return parsed.origin
}

async function adminRequest(url, token, options = {}) {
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

async function getAdminToken(keycloakUrl, username, password) {
  const form = new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli', username, password })
  const { body } = await adminRequest(
    `${keycloakUrl}/realms/master/protocol/openid-connect/token`, null,
    { method: 'POST', body: form, headers: { 'content-type': 'application/x-www-form-urlencoded' } },
  )
  return body.access_token
}

function runPsql(sql) {
  const databaseUser = process.env.DATABASE_USERNAME || 'atelie'
  const databaseName = process.env.DATABASE_NAME || 'atelie'
  if (!/^[A-Za-z0-9_]+$/.test(databaseUser) || !/^[A-Za-z0-9_]+$/.test(databaseName)) {
    throw new Error('Local database name or username contains unsupported characters.')
  }
  return execFileSync('docker', [
    'compose', '-f', composeFile(), 'exec', '-T', 'postgres', 'psql',
    '-v', 'ON_ERROR_STOP=1', '-U', databaseUser, '-d', databaseName, '-At', '-c', sql,
  ], { cwd: servicesRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}

async function withLocalKeycloak(action) {
  const keycloakUrl = localUrl(process.env.KEYCLOAK_BASE_URL || 'http://localhost:8180', 'KEYCLOAK_BASE_URL')
  const realm = process.env.KEYCLOAK_REALM || 'atelie'
  const token = await getAdminToken(keycloakUrl, process.env.KEYCLOAK_ADMIN || 'admin', process.env.KEYCLOAK_ADMIN_PASSWORD || 'admin')
  return action(keycloakUrl, realm, token)
}

export async function createStoreRegistrationClient() {
  return withLocalKeycloak(async (keycloakUrl, realm, token) => {
    const suffix = randomBytes(6).toString('hex')
    const email = `${usernamePrefix}${suffix}@atelie.test`
    const password = randomBytes(24).toString('base64url')
    const { response } = await adminRequest(`${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users`, token, {
      method: 'POST',
      body: JSON.stringify({
        username: email, email, enabled: true, emailVerified: true,
        firstName: 'Cliente', lastName: 'E2E', attributes: { e2eManaged: ['true'] },
      }),
    })
    const userId = response.headers.get('location')?.split('/').filter(Boolean).at(-1)
    if (!userId || !/^[0-9a-f-]{36}$/i.test(userId)) throw new Error('Local Keycloak did not return a valid generated user ID.')

    try {
      await adminRequest(`${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${userId}/reset-password`, token, {
        method: 'PUT', body: JSON.stringify({ type: 'password', value: password, temporary: false }),
      })
      const { body: role } = await adminRequest(`${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/roles/CLIENT`, token)
      await adminRequest(`${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${userId}/role-mappings/realm`, token, {
        method: 'POST', body: JSON.stringify([role]),
      })
    } catch (error) {
      await adminRequest(`${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${userId}`, token, { method: 'DELETE' })
      throw error
    }

    return { userId, email, username: email, password, realm, keycloakUrl }
  })
}

export async function cleanupStoreRegistrationClient(client) {
  if (!client) return
  if (!/^[0-9a-f-]{36}$/i.test(client.userId)
      || !client.email.startsWith(usernamePrefix)
      || !client.email.endsWith('@atelie.test')) {
    throw new Error('Refusing to clean an account that is not a generated store E2E fixture.')
  }

  const stores = runPsql(`SELECT id FROM store.stores WHERE artisan_id = '${client.userId}'`)
    .split('\n').filter(id => /^[0-9a-f-]{36}$/i.test(id))
  const bucket = process.env.MINIO_BUCKET || 'atelie-media'
  if (!/^[a-z0-9.-]+$/.test(bucket)) throw new Error('Local MinIO bucket name contains unsupported characters.')
  for (const storeId of stores) {
    execFileSync('docker', [
      'compose', '-f', composeFile(), 'run', '--rm', '--no-deps',
      '--entrypoint', '/bin/sh', 'minio-init', '-c',
      `mc rm --recursive --force local/${bucket}/stores/${storeId}`,
    ], { cwd: servicesRoot, stdio: ['ignore', 'pipe', 'pipe'] })
  }

  runPsql(`
    BEGIN;
    DELETE FROM integration.outbox_event
      WHERE aggregate_id IN (SELECT id FROM store.stores WHERE artisan_id = '${client.userId}');
    WITH removed_stores AS (
      DELETE FROM store.stores WHERE artisan_id = '${client.userId}' RETURNING address_id
    )
    DELETE FROM store.store_addresses
      WHERE id IN (SELECT address_id FROM removed_stores);
    DELETE FROM accounts.accounts WHERE keycloak_id = '${client.userId}'::uuid AND email = '${client.email}';
    COMMIT;
  `)

  await withLocalKeycloak(async (keycloakUrl, realm, token) => {
    const query = new URLSearchParams({ username: client.email, exact: 'true' })
    const { body: users } = await adminRequest(
      `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users?${query}`, token,
    )
    const user = users.find(candidate => candidate.id === client.userId && candidate.attributes?.e2eManaged?.includes('true'))
    if (user) {
      await adminRequest(`${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${client.userId}`, token, { method: 'DELETE' })
    }
  })
}
