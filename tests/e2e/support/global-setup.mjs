import { randomInt } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { loadEnvFile } from 'node:process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { localComposeCommand } from './compose-command.mjs'

// Prepara um ambiente local zerado (ex.: CI) para os testes que usam a conta E2E real:
// 1. conclui o cadastro da conta E2E na API, senão toda rota protegida responde ACCOUNT_INCOMPLETE
//    e o front redireciona para /profile;
// 2. garante um produto "Vaso" pesquisável para carrinho e favoritos.
// Ambas as etapas são idempotentes e não alteram ambientes que já têm esses dados.

const frontRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const backendRoot = resolve(frontRoot, '..', 'Atelie-Digital')
const backendEnvPath = resolve(backendRoot, '.env')

function localOrigin(value, name) {
  const url = new URL(value)
  if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
    throw new Error(`${name} must point to a local development service; refusing to modify a remote environment.`)
  }
  return url.origin
}

function newCpf() {
  const digits = Array.from({ length: 9 }, () => randomInt(0, 10))
  const checkDigit = length => {
    const sum = digits.slice(0, length).reduce((total, digit, index) => total + digit * (length + 1 - index), 0)
    return (sum * 10) % 11 % 10
  }
  digits.push(checkDigit(9))
  digits.push(checkDigit(10))
  return digits.join('')
}

async function clientToken(keycloakUrl, username, password) {
  const realm = process.env.VITE_KEYCLOAK_REALM || process.env.KEYCLOAK_REALM || 'atelie'
  const clientId = process.env.VITE_KEYCLOAK_CLIENT_ID || 'atelie-web'
  const response = await fetch(`${keycloakUrl}/realms/${encodeURIComponent(realm)}/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'password', client_id: clientId, username, password, scope: 'openid' }),
  })
  if (!response.ok) throw new Error(`Keycloak rejected the E2E client login (HTTP ${response.status}).`)
  return (await response.json()).access_token
}

async function ensureClientAccountComplete() {
  const username = process.env.E2E_USERNAME
  const password = process.env.E2E_PASSWORD
  if (!username || !password) return

  const keycloakUrl = localOrigin(process.env.KEYCLOAK_BASE_URL || 'http://localhost:8180', 'KEYCLOAK_BASE_URL')
  const apiUrl = localOrigin(process.env.E2E_API_URL || process.env.VITE_API_PROXY_TARGET || 'http://localhost:8080', 'E2E_API_URL')
  const token = await clientToken(keycloakUrl, username, password)
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' }

  const current = await fetch(`${apiUrl}/api/accounts/me`, { headers })
  if (current.ok) return
  const body = await current.text()
  if (!(current.status === 404 || (current.status === 403 && body.includes('ACCOUNT_INCOMPLETE')))) {
    throw new Error(`Unexpected HTTP ${current.status} while checking the E2E client account: ${body}`)
  }

  const completed = await fetch(`${apiUrl}/api/accounts/me/complete`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      first_name: 'Cliente',
      last_name: 'Teste',
      cellphone: '11999999999',
      date_of_birth: '1990-05-20',
      cpf: newCpf(),
      address: {
        zip_code: '01001000', street: 'Praça da Sé', number: '100', complement: '',
        neighborhood: 'Sé', city: 'São Paulo', state: 'SP', main: true,
      },
    }),
  })
  if (!completed.ok) {
    throw new Error(`Could not complete the E2E client account (HTTP ${completed.status}): ${await completed.text()}`)
  }
}

function ensureSearchableProduct() {
  const databaseUser = process.env.DATABASE_USERNAME || 'atelie'
  const databaseName = process.env.DATABASE_NAME || 'atelie'
  if (!/^[A-Za-z0-9_]+$/.test(databaseUser) || !/^[A-Za-z0-9_]+$/.test(databaseName)) {
    throw new Error('Local database name or username contains unsupported characters.')
  }

  // IDs fixos tornam o seed idempotente; só insere se não houver nenhum "Vaso" ativo.
  const sql = `
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM product.products WHERE lower(name) LIKE '%vaso%' AND is_deleted = false
      ) THEN
        INSERT INTO store.store_addresses
          (id, street, address_number, neighborhood, city, state, zip_code, complement)
        VALUES ('00000000-0000-4000-8000-00000000e201', 'Rua da Loja Seed E2E', '15', 'Sé', 'São Paulo', 'SP', '01001000', NULL)
        ON CONFLICT (id) DO NOTHING;
        INSERT INTO store.stores
          (id, artisan_id, category_id, address_id, name, phone, email, description)
        VALUES ('00000000-0000-4000-8000-00000000e202', '00000000-0000-4000-8000-00000000e203',
          '11111111-1111-4111-8111-111111111101', '00000000-0000-4000-8000-00000000e201',
          'Loja Seed E2E', '(11) 99999-0000', 'loja-seed-e2e@atelie.test', 'Loja semeada para testes E2E')
        ON CONFLICT (id) DO NOTHING;
        INSERT INTO accounts.sub_accounts
          (id, store_id, provider_external_id, correlation_id, status, created_at)
        VALUES ('00000000-0000-4000-8000-00000000e204', '00000000-0000-4000-8000-00000000e202',
          'sacc_seed_e2e', '00000000-0000-4000-8000-00000000e205', 'ACTIVE', now())
        ON CONFLICT (id) DO NOTHING;
        INSERT INTO product.products (id, store_id, name, description)
        VALUES ('00000000-0000-4000-8000-00000000e206', '00000000-0000-4000-8000-00000000e202',
          'Vaso Seed E2E', 'Produto semeado para testes E2E.')
        ON CONFLICT (id) DO NOTHING;
        INSERT INTO product.product_variations
          (id, product_id, price, weight, length, width, height, sku, stock, color, size, is_primary)
        VALUES ('00000000-0000-4000-8000-00000000e207', '00000000-0000-4000-8000-00000000e206',
          49.90, 0.500, 15, 15, 20, 'VASO-SEED-E2E', 100, 'Natural', 'Único', true)
        ON CONFLICT (id) DO NOTHING;
      END IF;
    END $$;
  `
  const { command, cwd } = localComposeCommand(
    'exec', '-T', 'postgres', 'psql',
    '-v', 'ON_ERROR_STOP=1', '-U', databaseUser, '-d', databaseName, '-c', sql,
  )
  execFileSync('docker', command, { cwd, stdio: 'pipe' })
}

export default async function globalSetup() {
  if (existsSync(resolve(frontRoot, '.env'))) loadEnvFile(resolve(frontRoot, '.env'))
  if (existsSync(backendEnvPath)) loadEnvFile(backendEnvPath)

  await ensureClientAccountComplete()
  if (process.env.CI) ensureSearchableProduct()
}
