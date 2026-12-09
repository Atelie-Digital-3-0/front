import { test, expect } from '@playwright/test'
import { loginAsArtisan } from './support/artisan-auth.mjs'

const storeId = '00000000-0000-4000-8000-000000000d01'
const store = {
  id: storeId,
  artisan_id: '00000000-0000-4000-8000-000000000d02',
  name: 'Loja Artesã E2E',
  phone: '(11) 98888-7777',
  email: 'loja-e2e@atelie.test',
  description: 'Loja usada pelo teste ponta a ponta.',
  category: { id: '11111111-1111-4111-8111-111111111101', name: 'Cerâmica' },
  image: null,
  banner: null,
  address: {
    id: '00000000-0000-4000-8000-000000000d03',
    street: 'Rua E2E', number: '42', neighborhood: 'Centro', city: 'São Paulo',
    state: 'SP', zip_code: '01001000', complement: 'Sala E2E',
  },
  created_at: '2026-12-01T12:00:00Z', updated_at: '2026-12-01T12:00:00Z',
}

test('artisan opens dashboard, store profile, and edits store data', async ({ page }) => {
  await page.route('**/api/stores/me', route => route.fulfill({
    contentType: 'application/json', body: JSON.stringify(store),
  }))
  await page.route('**/api/accounts/stores/*/subaccount', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ id: '00000000-0000-4000-8000-000000000d04', store_id: storeId, status: 'ACTIVE', provider_external_id: 'sacc-e2e' }),
  }))
  await page.route('**/api/stores/00000000-0000-4000-8000-000000000d01', route => route.fulfill({
    contentType: 'application/json', body: JSON.stringify({
      id: '00000000-0000-4000-8000-000000000d01', artisan_id: '00000000-0000-4000-8000-000000000d02', name: 'Loja Artesã E2E', phone: '(11) 98888-7777', email: 'loja-e2e@atelie.test', description: 'Loja usada pelo teste ponta a ponta.', category: { id: '11111111-1111-4111-8111-111111111101', name: 'Cerâmica' }, image: null, banner: null, address: { id: '00000000-0000-4000-8000-000000000d03', street: 'Rua E2E', number: '42', neighborhood: 'Centro', city: 'São Paulo', state: 'SP', zip_code: '01001000', complement: 'Sala E2E' }, created_at: '2026-12-01T12:00:00Z', updated_at: '2026-12-01T12:00:00Z',
    }),
  }))
  await page.route('**/api/stores/categories', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify([{ id: store.category.id, name: store.category.name }]),
  }))
  await page.route('**/api/products/search*', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ content: [], total_elements: 0, number: 0, size: 20, total_pages: 0 }),
  }))
  await page.route('**/api/orders/artisans*', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ content: [], total_elements: 0, number: 0, size: 100, total_pages: 0 }),
  }))
  await page.route(`**/api/stores/${storeId}/products*`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ content: [], total_elements: 0, number: 0, size: 20, total_pages: 0 }),
  }))

  await loginAsArtisan(page)
  await page.goto('/artisan/dashboard')
  await expect(page.getByRole('link', { name: 'Dashboard', exact: true })).toBeVisible()
  await expect(page.getByText('Produtos ativos')).toBeVisible()

  await page.goto(`/artisan/store/profile/${storeId}`)
  await expect(page.getByRole('heading', { name: 'Loja Artesã E2E' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Editar Loja' })).toBeVisible()
  await page.getByRole('link', { name: 'Editar Loja' }).click()

  await expect(page).toHaveURL('/artisan/store/edit')
  await expect(page.getByRole('heading', { name: 'Editar Loja' })).toBeVisible()

  await page.locator('textarea[name="description"]').fill('Descrição atualizada pelo E2E.')
  await page.route('**/api/stores/**', async route => {
    if (route.request().method() === 'PATCH') {
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ ...store, description: 'Descrição atualizada pelo E2E.' }),
      })
    }
    return route.continue()
  })

  await page.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect(page).toHaveURL('/artisan/dashboard')
})
