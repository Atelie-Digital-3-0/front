import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { loadEnvFile } from 'node:process'
import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { localComposeCommand } from './compose-command.mjs'

const frontRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const servicesRoot = resolve(frontRoot, '..')
const backendRoot = resolve(servicesRoot, 'Atelie-Digital')
const frontEnvPath = resolve(frontRoot, '.env')
const backendEnvPath = resolve(backendRoot, '.env')
const usernamePrefix = 'cliente-e2e-incompleto-'

function readEnvValue(key) {
  const match = readFileSync(frontEnvPath, 'utf8').match(new RegExp(`^${key}=(.*)$`, 'm'))
  return match?.[1] ?? ''
}

function writeFrontEnv(values) {
  const lines = readFileSync(frontEnvPath, 'utf8').split(/\r?\n/)
  for (const [key, value] of Object.entries(values)) {
    const index = lines.findIndex(line => line.startsWith(`${key}=`))
    if (index >= 0) lines[index] = `${key}=${value}`
    else lines.push(`${key}=${value}`)
  }
  writeFileSync(frontEnvPath, `${lines.filter((line, index) => line || index < lines.length - 1).join('\n').replace(/\n*$/, '')}\n`)
  chmodSync(frontEnvPath, 0o600)
  Object.assign(process.env, values)
}

function localUrl(value, name) {
  const parsed = new URL(value)
  if (!['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)) {
    throw new Error(`${name} must point to a local development service; refusing to modify a remote environment.`)
  }
  return parsed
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
  if (!response.ok) {
    throw new Error(`Keycloak Admin API returned HTTP ${response.status} for ${options.method || 'GET'} ${url}: ${body}`)
  }
  return { response, body: body ? JSON.parse(body) : null }
}

async function getAdminToken(keycloakUrl, adminUsername, adminPassword) {
  const form = new URLSearchParams({
    grant_type: 'password',
    client_id: 'admin-cli',
    username: adminUsername,
    password: adminPassword,
  })
  const { body } = await adminRequest(
    `${keycloakUrl}/realms/master/protocol/openid-connect/token`,
    null,
    { method: 'POST', body: form, headers: { 'content-type': 'application/x-www-form-urlencoded' } },
  )
  return body.access_token
}

function resetLocalAccount(keycloakId, email) {
  if (!/^[0-9a-f-]{36}$/i.test(keycloakId) || !email.endsWith('@atelie.test')) {
    throw new Error('Refusing to clean an account that is not a generated E2E fixture.')
  }
  const databaseUser = process.env.DATABASE_USERNAME || 'atelie'
  const databaseName = process.env.DATABASE_NAME || 'atelie'
  if (!/^[A-Za-z0-9_]+$/.test(databaseUser) || !/^[A-Za-z0-9_]+$/.test(databaseName)) {
    throw new Error('Local database name or username contains unsupported characters.')
  }

  const { command, cwd } = localComposeCommand(
    'exec', '-T', 'postgres', 'psql',
    '-v', 'ON_ERROR_STOP=1', '-U', databaseUser, '-d', databaseName,
    '-c', `DELETE FROM accounts.accounts WHERE keycloak_id = '${keycloakId}'::uuid AND email = '${email}'`,
  )
  execFileSync('docker', command, { cwd, stdio: 'pipe' })
}

async function findUser(keycloakUrl, token, username, realm) {
  const query = new URLSearchParams({ username, exact: 'true' })
  const { body } = await adminRequest(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users?${query}`,
    token,
  )
  return body[0]
}

async function removeManagedUser(keycloakUrl, token, username, realm) {
  if (!username) return
  if (!username.startsWith(usernamePrefix)) return
  const user = await findUser(keycloakUrl, token, username, realm)
  if (!user) return
  resetLocalAccount(user.id, user.email || '')
  await deleteKeycloakUser(keycloakUrl, token, user.id, realm)
}

async function deleteKeycloakUser(keycloakUrl, token, userId, realm) {
  await adminRequest(
    `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(userId)}`,
    token,
    { method: 'DELETE' },
  )
}

async function withLocalKeycloak(action) {
  if (existsSync(backendEnvPath)) loadEnvFile(backendEnvPath)
  const keycloakUrl = localUrl(process.env.KEYCLOAK_BASE_URL || 'http://localhost:8180', 'KEYCLOAK_BASE_URL')
  const realm = process.env.KEYCLOAK_REALM || 'atelie'
  const adminUsername = process.env.KEYCLOAK_ADMIN || 'admin'
  const adminPassword = process.env.KEYCLOAK_ADMIN_PASSWORD || 'admin'
  const token = await getAdminToken(keycloakUrl.origin, adminUsername, adminPassword)
  return action(keycloakUrl.origin, token)
}

export async function prepareIncompleteClient() {
  if (!existsSync(frontEnvPath)) {
    throw new Error('Create front/.env from front/.env.example before running E2E tests.')
  }

  return withLocalKeycloak(async (keycloakUrl, token) => {
    const realm = process.env.KEYCLOAK_REALM || 'atelie'
    await removeManagedUser(keycloakUrl, token, readEnvValue('E2E_INCOMPLETE_USERNAME'), realm)

    const suffix = randomBytes(5).toString('hex')
    const username = `${usernamePrefix}${suffix}`
    const email = `${username}@atelie.test`
    const password = randomBytes(24).toString('base64url')

    const { response: createdResponse } = await adminRequest(`${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users`, token, {
      method: 'POST',
      body: JSON.stringify({
        username: email,
        email,
        enabled: true,
        emailVerified: true,
        firstName: 'Cliente',
        lastName: 'E2E',
        attributes: { e2eManaged: ['true'] },
      }),
    })

    const location = createdResponse.headers.get('location')
    const userId = location?.split('/').filter(Boolean).at(-1)
    if (!userId || !/^[0-9a-f-]{36}$/i.test(userId)) {
      throw new Error('Keycloak created the E2E user but returned no valid user ID in the Location header.')
    }
    writeFrontEnv({ E2E_INCOMPLETE_USERNAME: email, E2E_INCOMPLETE_PASSWORD: password })

    try {
      await adminRequest(
        `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(userId)}/reset-password`,
        token,
        { method: 'PUT', body: JSON.stringify({ type: 'password', value: password, temporary: false }) },
      )
      const { body: role } = await adminRequest(
        `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/roles/CLIENT`,
        token,
      )
      await adminRequest(
        `${keycloakUrl}/admin/realms/${encodeURIComponent(realm)}/users/${encodeURIComponent(userId)}/role-mappings/realm`,
        token,
        { method: 'POST', body: JSON.stringify([role]) },
      )
    } catch (error) {
      await deleteKeycloakUser(keycloakUrl, token, userId, realm)
      writeFrontEnv({ E2E_INCOMPLETE_USERNAME: '', E2E_INCOMPLETE_PASSWORD: '' })
      throw error
    }
  })
}

export async function cleanupIncompleteClient() {
  const username = readEnvValue('E2E_INCOMPLETE_USERNAME')
  if (!username) return

  await withLocalKeycloak(async (keycloakUrl, token) => {
    const realm = process.env.KEYCLOAK_REALM || 'atelie'
    await removeManagedUser(keycloakUrl, token, username, realm)
    writeFrontEnv({ E2E_INCOMPLETE_USERNAME: '', E2E_INCOMPLETE_PASSWORD: '' })
  })
}
