import { expect } from '@playwright/test'

export async function loginAsClient(page, account = 'E2E') {
  const username = typeof account === 'string' ? process.env[`${account}_USERNAME`] : account.username
  const password = typeof account === 'string' ? process.env[`${account}_PASSWORD`] : account.password

  if (!username || !password) {
    throw new Error(
      `Add ${account}_USERNAME and ${account}_PASSWORD to front/.env for a dedicated E2E client account.`,
    )
  }

  await page.goto('/')
  await page.getByRole('button', { name: 'Perfil' }).click()
  await expect(page).toHaveURL(/\/realms\/atelie\/protocol\/openid-connect\/auth/)
  await page.locator('#username').fill(username)
  await page.locator('#password').fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()
  await expect(page).not.toHaveURL(/\/auth\/callback/)
  await expect(page.getByRole('button', { name: 'Perfil' })).toBeVisible()
}
