import { test, expect } from '@playwright/test'

const username = process.env.E2E_USERNAME || 'cliente@atelie.dev'
const password = process.env.E2E_PASSWORD || 'dev123'

test('client can sign in through Keycloak', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('button', { name: 'Perfil' }).click()

  await expect(page).toHaveURL(/\/realms\/atelie\/protocol\/openid-connect\/auth/)
  await page.locator('#username').fill(username)
  await page.locator('#password').fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()

  await expect(page).toHaveURL(`${new URL(page.url()).origin}/`) 
  await expect(page.getByRole('button', { name: 'Perfil' })).toBeVisible()
})
