import { test, expect } from '@playwright/test'
import { loginAsArtisan } from './support/artisan-auth.mjs'

const storeId = '00000000-0000-4000-8000-000000000801'
const productId = '00000000-0000-4000-8000-000000000802'
const variationId = '00000000-0000-4000-8000-000000000803'
const imageId = '00000000-0000-4000-8000-000000000804'

const originalProduct = {
  id: productId,
  store_id: storeId,
  name: 'Cachepô de Cerâmica E2E',
  description: 'Cachepô artesanal em cerâmica.',
  is_favorite: false,
  variations: [{
    id: variationId,
    price: 42,
    weight: 0.3,
    length: 14,
    width: 14,
    height: 12,
    sku: 'CACHEPO-E2E',
    stock: 4,
    color: 'Terracota',
    size: 'Médio',
    primary: true,
    images: [{
      id: imageId,
      url: 'http://localhost/e2e-cachepo.png',
      display_order: 0,
      created_at: '2026-12-01T12:00:00Z',
    }],
    created_at: '2026-12-01T12:00:00Z',
    updated_at: '2026-12-01T12:00:00Z',
  }],
  created_at: '2026-12-01T12:00:00Z',
  updated_at: '2026-12-01T12:00:00Z',
}

const updatedProduct = {
  ...originalProduct,
  name: 'Cachepô Azul E2E',
  description: 'Cachepô artesanal azul para plantas pequenas.',
  variations: [{
    ...originalProduct.variations[0],
    price: 54.5,
    stock: 9,
    color: 'Azul',
  }],
}

const store = {
  id: storeId,
  artisan_id: '00000000-0000-4000-8000-000000000805',
  name: 'Ateliê E2E Isolado',
  phone: '(11) 98888-7777',
  email: 'e2e-store@atelie.dev',
  description: 'Loja para testes automatizados.',
  category: { id: '00000000-0000-4000-8000-000000000806', name: 'Decoração' },
  image: null,
  banner: null,
  address: {
    id: '00000000-0000-4000-8000-000000000807',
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

test('artisan edits product details and variation inventory', async ({ page }) => {
  let product = originalProduct
  let productUpdatePayload
  let variationUpdatePayload

  await page.route('**/api/stores/me', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(store),
  }))

  await page.route(`**/api/products/${productId}`, async route => {
    if (route.request().method() === 'GET') {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(product) })
    }
    productUpdatePayload = route.request().postDataJSON()
    product = updatedProduct
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(product) })
  })

  await page.route(`**/api/products/${productId}/variations/${variationId}`, async route => {
    const body = route.request().postData() ?? ''
    const requestPart = body.match(/name="request"; filename="blob"[^\r]*\r\nContent-Type: application\/json\r\n\r\n([\s\S]*?)\r\n------WebKitFormBoundary/)
    expect(requestPart, 'variation update should include its JSON request part').not.toBeNull()
    variationUpdatePayload = JSON.parse(requestPart[1])
    product = updatedProduct
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(product) })
  })

  await page.route(`**/api/stores/${storeId}/products*`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      content: [product],
      total_elements: 1,
      number: 0,
      size: 4,
      total_pages: 1,
    }),
  }))

  await loginAsArtisan(page)
  await page.goto(`/artisan/products/edit/${productId}`)
  await expect(page.getByRole('heading', { name: 'Editar Produto' })).toBeVisible()

  await page.getByRole('textbox', { name: 'Nome*' }).fill(updatedProduct.name)
  await page.locator('textarea').fill(updatedProduct.description)
  await page.getByRole('textbox', { name: 'Cor' }).fill('Azul')
  await page.getByRole('spinbutton', { name: 'Preço (R$)*' }).fill('54.50')
  await page.getByRole('spinbutton', { name: 'Estoque*' }).fill('9')

  await page.getByRole('button', { name: 'Salvar Alterações' }).click()

  await expect(page).toHaveURL('/artisan/products')
  expect(productUpdatePayload).toEqual({
    name: updatedProduct.name,
    description: updatedProduct.description,
  })
  expect(variationUpdatePayload).toEqual({
    price: 54.5,
    stock: 9,
    weight: 0.3,
    length: 14,
    width: 14,
    height: 12,
    sku: 'CACHEPO-E2E',
    color: 'Azul',
    size: 'Médio',
  })
  await expect(page.getByText(updatedProduct.name, { exact: true })).toBeVisible()
  await expect(page.getByText('R$ 54,50', { exact: true })).toBeVisible()
  await expect(page.getByText('9 unid.', { exact: true })).toBeVisible()
})
