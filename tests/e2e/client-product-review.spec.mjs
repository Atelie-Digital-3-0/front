import { test, expect } from '@playwright/test'
import { loginAsClient } from './support/client-auth.mjs'

const productId = '00000000-0000-4000-8000-000000000501'
const variationId = '00000000-0000-4000-8000-000000000502'
const storeId = '00000000-0000-4000-8000-000000000503'

const product = {
  id: productId,
  store_id: storeId,
  name: 'Vaso E2E',
  description: 'Vaso artesanal para teste de avaliação.',
  is_favorite: false,
  variations: [{
    id: variationId,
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

test('client submits a review for a delivered purchase', async ({ page }) => {
  await page.route(`**/api/products/${productId}`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify(product),
  }))

  await page.route(`**/api/stores/${storeId}`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ name: 'Ateliê E2E' }),
  }))

  await page.route(`**/api/reviews/${productId}`, async route => {
    if (route.request().method() === 'GET') {
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ reviews: [], total: 0, average_rating: 0 }),
      })
    }

    const body = route.request().postDataJSON()
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        id: '00000000-0000-4000-8000-000000000504',
        user_id: '00000000-0000-4000-8000-000000000505',
        product_id: productId,
        rating: body.rating,
        comment: body.comment,
        user_name: 'Cliente E2E',
        user_profile_image_url: null,
        variant_name: 'Terracota',
      }),
    })
  })

  await page.route(`**/api/products/${productId}/reviews/summary`, route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ productId, summary: 'Clientes elogiam o acabamento artesanal.' }),
  }))

  await page.route('**/api/products/search?*', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ content: [], total_elements: 0, number: 0, size: 5, total_pages: 0 }),
  }))

  await loginAsClient(page)
  await page.goto(`/product/${productId}`)

  await expect(page.getByRole('heading', { name: /Vaso E2E/ })).toBeVisible()
  await page.getByRole('button', { name: 'Adicionar avaliação' }).click()
  await expect(page.getByRole('heading', { name: 'Avaliar produto' })).toBeVisible()

  await page.getByRole('button', { name: '5 estrelas' }).click()
  await page.getByRole('textbox', { name: 'Comentário (opcional)' }).fill('Acabamento bonito e embalagem cuidadosa.')

  const createReview = page.waitForResponse(response =>
    response.request().method() === 'POST' && response.url().includes(`/api/reviews/${productId}`),
  )
  await page.getByRole('button', { name: 'Enviar avaliação' }).click()

  const response = await createReview
  expect(response.ok()).toBeTruthy()
  expect(response.request().postDataJSON()).toEqual({
    rating: 5,
    comment: 'Acabamento bonito e embalagem cuidadosa.',
    variation_id: variationId,
  })

  await expect(page.getByRole('heading', { name: 'Avaliar produto' })).toHaveCount(0)
  await expect(page.getByRole('main').getByText('Cliente E2E', { exact: true })).toBeVisible()
  await expect(page.getByText('Acabamento bonito e embalagem cuidadosa.')).toBeVisible()
  await expect(page.getByText('1 avaliações', { exact: true })).toBeVisible()
})
