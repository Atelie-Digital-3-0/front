import { test, expect } from '@playwright/test'
import { loginAsArtisan } from './support/artisan-auth.mjs'

const storeId = '00000000-0000-4000-8000-000000000b01'
const productId = '00000000-0000-4000-8000-000000000b02'

const store = {
  id: storeId,
  artisan_id: '00000000-0000-4000-8000-000000000b03',
  name: 'Ateliê E2E Isolado',
  phone: '(11) 98888-7777',
  email: 'e2e-store@atelie.dev',
  description: 'Loja para testes automatizados.',
  category: { id: '00000000-0000-4000-8000-000000000b04', name: 'Decoração' },
  image: null,
  banner: null,
  address: {
    id: '00000000-0000-4000-8000-000000000b05',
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

const product = {
  id: productId,
  store_id: storeId,
  name: 'Vaso de Cerâmica E2E',
  description: 'Vaso criado para validar a exclusão do catálogo.',
  is_favorite: false,
  variations: [{
    id: '00000000-0000-4000-8000-000000000b06',
    price: 39.9,
    weight: 0.4,
    length: 12,
    width: 12,
    height: 18,
    sku: 'VASO-E2E',
    stock: 5,
    color: 'Terracota',
    size: null,
    primary: true,
    images: [],
    created_at: '2026-12-01T12:00:00Z',
    updated_at: '2026-12-01T12:00:00Z',
  }],
  created_at: '2026-12-01T12:00:00Z',
  updated_at: '2026-12-01T12:00:00Z',
}

test('artisan can cancel or confirm product deletion', async ({ page }) => {
  let productExists = true
  let deleteRequests = 0

  await page.route('**/api/stores/me', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(store),
  }))
  await page.route(`**/api/stores/${storeId}/products*`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      content: productExists ? [product] : [],
      total_elements: productExists ? 1 : 0,
      number: 0,
      size: 4,
      total_pages: productExists ? 1 : 0,
    }),
  }))
  await page.route(`**/api/products/${productId}`, route => {
    if (route.request().method() !== 'DELETE') return route.continue()
    deleteRequests += 1
    productExists = false
    return route.fulfill({ status: 204 })
  })

  await loginAsArtisan(page)
  await page.goto('/artisan/products')

  const productRow = page.getByRole('row').filter({ hasText: product.name })
  await expect(productRow).toBeVisible()

  await productRow.getByRole('button', { name: 'Excluir' }).click()
  await expect(page.getByRole('heading', { name: 'Excluir produto' })).toBeVisible()
  await expect(page.getByText(`Tem certeza que deseja excluir "${product.name}"? Esta ação não pode ser desfeita.`)).toBeVisible()

  const modal = page.locator('.fixed.inset-0')
  await modal.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('heading', { name: 'Excluir produto' })).toHaveCount(0)
  await expect(productRow).toBeVisible()
  expect(deleteRequests).toBe(0)

  await productRow.getByRole('button', { name: 'Excluir' }).click()
  const deleteResponse = page.waitForResponse(response =>
    response.request().method() === 'DELETE' && response.url().endsWith(`/api/products/${productId}`),
  )
  await page.locator('.fixed.inset-0').getByRole('button', { name: 'Excluir' }).click()
  expect((await deleteResponse).status()).toBe(204)

  await expect(page.getByText('Nenhum produto cadastrado', { exact: true })).toBeVisible()
  await expect(page.getByText(product.name, { exact: true })).toHaveCount(0)
  expect(deleteRequests).toBe(1)
})
