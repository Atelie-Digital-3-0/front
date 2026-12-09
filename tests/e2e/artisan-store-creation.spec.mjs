import { test, expect } from '@playwright/test'
import { loginAsClient } from './support/client-auth.mjs'

const storeId = '00000000-0000-4000-8000-000000000601'
const categoryId = '00000000-0000-4000-8000-000000000602'

const store = {
  id: storeId,
  artisan_id: '00000000-0000-4000-8000-000000000603',
  name: 'Ateliê E2E Isolado',
  phone: '(11) 98888-7777',
  email: 'e2e-store@atelie.dev',
  description: 'Loja criada no cenário automatizado.',
  category: { id: categoryId, name: 'Decoração' },
  image: null,
  banner: null,
  address: {
    id: '00000000-0000-4000-8000-000000000604',
    street: 'Praça da Sé',
    number: '10',
    neighborhood: 'Sé',
    city: 'São Paulo',
    state: 'SP',
    zip_code: '01001-000',
    complement: null,
  },
  created_at: '2026-12-01T12:00:00Z',
  updated_at: '2026-12-01T12:00:00Z',
}

test('client creates a store and receives artisan access', async ({ page }) => {
  let createRequest
  let createRequestCount = 0

  await page.route('**/api/stores/categories', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify([{ id: categoryId, name: 'Decoração' }]),
  }))

  await page.route('**/api/stores/addresses/zip-code/01001000', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      zipCode: '01001000',
      street: 'Praça da Sé',
      neighborhood: 'Sé',
      city: 'São Paulo',
      state: 'SP',
    }),
  }))

  await page.route('**/api/stores', async route => {
    if (route.request().method() !== 'POST') return route.continue()
    const body = route.request().postData() ?? ''
    const requestPart = body.match(/name="request"; filename="blob"[^\r]*\r\nContent-Type: application\/json\r\n\r\n([\s\S]*?)\r\n------WebKitFormBoundary/)
    expect(requestPart, 'store creation should include its JSON request part').not.toBeNull()
    createRequest = JSON.parse(requestPart[1])
    createRequestCount += 1
    expect(body).toContain('name="image"; filename="logo.png"')
    expect(body).toContain('name="banner"; filename="banner.png"')
    expect(route.request().headers()['content-type']).toContain('multipart/form-data')
    return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(store) })
  })

  // A outbox grants the artisan role after store creation; simulate that token refresh locally.
  await page.route('**/realms/atelie/protocol/openid-connect/token', async route => {
    if (!route.request().postData()?.includes('grant_type=refresh_token')) return route.continue()
    const accessToken = `e30.${Buffer.from(JSON.stringify({
      realm_access: { roles: ['CLIENT', 'ARTISAN'] },
    })).toString('base64url')}.e2e`
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ access_token: accessToken, refresh_token: 'e2e-refresh', expires_in: 300 }),
    })
  })

  await page.route('**/api/accounts/me', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      first_name: 'Cliente',
      last_name: 'E2E',
      email: 'cliente@atelie.dev',
      profile_image_url: null,
    }),
  }))

  await page.route(`**/api/stores/${storeId}/products*`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ content: [], total_elements: 0, number: 0, size: 5, total_pages: 0 }),
  }))
  await page.route('**/api/orders/artisans?*', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ content: [], total_elements: 0, number: 0, size: 100, total_pages: 0 }),
  }))
  await page.route(`**/api/accounts/stores/${storeId}/subaccount`, route => route.fulfill({
    status: 404,
    contentType: 'application/json',
    body: JSON.stringify({ message: 'Not found' }),
  }))
  await page.route('**/api/stores/me', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(store),
  }))

  await loginAsClient(page)
  await page.goto('/profile/change-artisan')
  await expect(page.getByRole('heading', { name: 'Você também cria produtos artesanais?' })).toBeVisible()
  await page.getByRole('link', { name: 'Continuar para criar loja' }).click()
  await expect(page).toHaveURL('/artisan/store/new')
  await expect(page.getByRole('heading', { name: 'Criar Minha Loja' })).toBeVisible()

  await page.getByRole('textbox', { name: 'Nome da Loja*' }).fill(store.name)
  await page.locator('textarea[name="description"]').fill(store.description)
  await page.locator('select[name="category_id"]').selectOption(categoryId)
  await page.getByRole('textbox', { name: 'Telefone*' }).fill(store.phone)
  await page.getByRole('textbox', { name: 'E-mail*' }).fill(store.email)

  const image = { name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/qioAAAAASUVORK5CYII=', 'base64') }
  const fileInputs = page.locator('input[type="file"]')
  await fileInputs.nth(0).setInputFiles(image)
  await fileInputs.nth(1).setInputFiles({ ...image, name: 'banner.png' })

  const zipCode = page.getByRole('textbox', { name: 'CEP*' })
  await zipCode.fill('01001-000')
  await zipCode.press('Tab')
  await expect(page.getByRole('textbox', { name: 'Rua*' })).toHaveValue('Praça da Sé')
  await page.getByRole('textbox', { name: 'Número*' }).fill('10')
  await page.getByRole('textbox', { name: 'Bairro*' }).fill('Sé')
  await page.getByRole('textbox', { name: 'Cidade*' }).fill('São Paulo')
  await page.getByRole('textbox', { name: 'Estado (UF)*' }).fill('sp')

  await page.getByRole('button', { name: 'Criar Loja' }).click()

  expect(createRequest).toEqual({
    name: store.name,
    phone: store.phone,
    email: store.email,
    description: store.description,
    category_id: categoryId,
    address: {
      street: store.address.street,
      number: store.address.number,
      neighborhood: store.address.neighborhood,
      city: store.address.city,
      state: store.address.state,
      zip_code: store.address.zip_code,
      complement: null,
    },
  })
  expect(createRequestCount).toBe(1)
  await expect(page).toHaveURL('/artisan/dashboard', { timeout: 15_000 })
  await expect(page.getByRole('link', { name: 'Sua Loja' })).toHaveAttribute('href', `/artisan/store/profile/${storeId}`)
  await expect(page.getByText('Produtos ativos', { exact: true })).toBeVisible()
})
