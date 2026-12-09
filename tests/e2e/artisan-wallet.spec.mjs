import { test, expect } from '@playwright/test'
import { loginAsArtisan } from './support/artisan-auth.mjs'

const storeId = '00000000-0000-4000-8000-000000000e01'

test('artisan views active wallet, balance, and withdrawal history', async ({ page }) => {
  await page.route('**/api/stores/me', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      id: storeId,
      artisan_id: '00000000-0000-4000-8000-000000000e02',
      name: 'Loja Carteira E2E', phone: '(11) 98888-7777', email: 'carteira@atelie.test',
      description: 'Carteira E2E',
      category: { id: '11111111-1111-4111-8111-111111111101', name: 'Cerâmica' },
      image: null, banner: null,
      address: { id: '00000000-0000-4000-8000-000000000e03', street: 'Rua E2E', number: '10', neighborhood: 'Centro', city: 'São Paulo', state: 'SP', zip_code: '01001000', complement: null },
      created_at: '2026-12-01T12:00:00Z', updated_at: '2026-12-01T12:00:00Z',
    }),
  }))
  await page.route(`**/api/accounts/stores/${storeId}/subaccount`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ id: '00000000-0000-4000-8000-000000000e04', store_id: storeId, provider_external_id: 'sacc-e2e', status: 'ACTIVE' }),
  }))
  await page.route(`**/api/accounts/stores/${storeId}/withdrawals/balance`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ available: 10000, blocked: 500, reserved: 1000, development: true }),
  }))
  await page.route(`**/api/accounts/stores/${storeId}/withdrawals*`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      content: [{ id: '00000000-0000-4000-8000-000000000e05', amount: 5000, fee: 80, net_amount: 4920, status: 'COMPLETED', created_at: '2026-12-01T12:00:00Z' }],
      total_elements: 1, number: 0, size: 10, total_pages: 1,
    }),
  }))
  await page.route('**/api/orders/artisans*', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ content: [], total_elements: 0, number: 0, size: 100, total_pages: 0 }),
  }))

  await loginAsArtisan(page)
  await page.goto('/artisan/wallet')

  await expect(page.getByRole('heading', { name: 'Carteira' })).toBeVisible()
  await expect(page.getByText('Disponível para saque')).toBeVisible()
  await expect(page.getByText('R$ 100,00')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Histórico de saques' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Concluído', exact: true })).toBeVisible()
})
