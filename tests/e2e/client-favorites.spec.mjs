import { test, expect } from '@playwright/test'

const username = process.env.E2E_USERNAME || 'cliente@atelie.dev'
const password = process.env.E2E_PASSWORD || 'dev123'

test('client searches products and toggles a favorite', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Perfil' }).click()

  await expect(page).toHaveURL(
    /\/realms\/atelie\/protocol\/openid-connect\/auth/
  )

  await page.locator('#username').fill(username)
  await page.locator('#password').fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()

  await expect(page).not.toHaveURL(/\/auth\/callback/)
  await page.goto('/search')

  await expect(
    page.getByRole('heading', { name: 'Todos os produtos' })
  ).toBeVisible()

  // Limpa o estado anterior caso o produto já esteja favoritado.
  const existingFavorite = page
    .getByRole('button', { name: 'Remover dos favoritos' })
    .first()

  if (await existingFavorite.count()) {
    await existingFavorite.click()
  }

  const addFavorite = page
    .getByRole('button', { name: 'Adicionar aos favoritos' })
    .first()

  await expect(addFavorite).toBeVisible()
  await addFavorite.click()

  await expect(
    page
      .getByRole('button', { name: 'Remover dos favoritos' })
      .first()
  ).toBeVisible()

  await page
    .getByRole('link', { name: 'Favoritos', exact: true })
    .click()

  await expect(page).toHaveURL(/\/favorite$/)
  await expect(
    page.getByRole('heading', { name: 'Meus Favoritos' })
  ).toBeVisible()

  const removeFavorite = page
    .getByRole('button', { name: 'Remover dos favoritos' })
    .first()

  await expect(removeFavorite).toBeVisible()
  await removeFavorite.click()

  await expect(
    page.getByRole('button', { name: 'Remover dos favoritos' })
  ).toHaveCount(0)
})