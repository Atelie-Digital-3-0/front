import { test, expect } from '@playwright/test'
import { loginAsArtisan } from './support/artisan-auth.mjs'

const storeId = '00000000-0000-4000-8000-000000000701'
const productId = '00000000-0000-4000-8000-000000000702'
const variationId = '00000000-0000-4000-8000-000000000703'

const store = {
  id: storeId,
  artisan_id: '00000000-0000-4000-8000-000000000704',
  name: 'Ateliê E2E Isolado',
  phone: '(11) 98888-7777',
  email: 'e2e-store@atelie.dev',
  description: 'Loja para testes automatizados.',
  category: { id: '00000000-0000-4000-8000-000000000705', name: 'Decoração' },
  image: null,
  banner: null,
  address: {
    id: '00000000-0000-4000-8000-000000000706',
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

const createdProduct = {
  id: productId,
  store_id: storeId,
  name: 'Caneca de Cerâmica E2E',
  description: 'Caneca artesanal feita à mão para teste.',
  is_favorite: false,
  variations: [{
    id: variationId,
    price: 49.9,
    weight: 0.25,
    length: 12,
    width: 10,
    height: 8,
    sku: 'CANECA-E2E-VERDE',
    stock: 6,
    color: 'Verde',
    size: 'Único',
    primary: true,
    images: [{
      id: '00000000-0000-4000-8000-000000000707',
      url: 'http://localhost/e2e-product.png',
      display_order: 0,
      created_at: '2026-12-01T12:00:00Z',
    }],
    created_at: '2026-12-01T12:00:00Z',
    updated_at: '2026-12-01T12:00:00Z',
  }],
  created_at: '2026-12-01T12:00:00Z',
  updated_at: '2026-12-01T12:00:00Z',
}

test('artisan creates a product with a primary variation and image', async ({ page }) => {
  let productWasCreated = false

  await page.route('**/api/stores/me', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(store),
  }))

  await page.route(`**/api/stores/${storeId}/products*`, async route => {
    if (route.request().method() === 'POST') {
      const body = route.request().postData() ?? ''
      expect(body).toContain('Caneca de Cerâmica E2E')
      expect(body).toContain('CANECA-E2E-VERDE')
      expect(body).toContain('image_indexes')
      expect(route.request().headers()['content-type']).toContain('multipart/form-data')
      productWasCreated = true
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(createdProduct) })
    }

    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        content: productWasCreated ? [createdProduct] : [],
        total_elements: productWasCreated ? 1 : 0,
        number: 0,
        size: 4,
        total_pages: productWasCreated ? 1 : 0,
      }),
    })
  })

  await loginAsArtisan(page)
  await page.goto('/artisan/products/new')
  await expect(page.getByRole('heading', { name: 'Cadastro do Produto' })).toBeVisible()

  await page.getByRole('textbox', { name: 'Nome*' }).fill(createdProduct.name)
  await page.locator('textarea').fill(createdProduct.description)
  await page.getByRole('textbox', { name: 'Cor' }).fill('Verde')
  await page.getByRole('textbox', { name: 'Tamanho' }).fill('Único')
  await page.getByRole('spinbutton', { name: 'Preço (R$)*' }).fill('49.90')
  await page.getByRole('spinbutton', { name: 'Estoque*' }).fill('6')
  await page.getByRole('textbox', { name: 'SKU' }).fill('CANECA-E2E-VERDE')
  await page.getByRole('spinbutton', { name: 'Comprimento' }).fill('12')
  await page.getByRole('spinbutton', { name: 'Largura' }).fill('10')
  await page.getByRole('spinbutton', { name: 'Altura' }).fill('8')
  await page.getByRole('spinbutton', { name: 'Peso (kg)' }).fill('0.25')

  await page.locator('input[type="file"]').setInputFiles({
    name: 'caneca.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/qioAAAAASUVORK5CYII=', 'base64'),
  })

  await page.getByRole('button', { name: 'Cadastrar Produto' }).click()

  await expect(page).toHaveURL('/artisan/products')
  await expect(page.getByText(createdProduct.name, { exact: true })).toBeVisible()
  await expect(page.getByText('R$ 49,90', { exact: true })).toBeVisible()
  await expect(page.getByText('6 unid.', { exact: true })).toBeVisible()
})
