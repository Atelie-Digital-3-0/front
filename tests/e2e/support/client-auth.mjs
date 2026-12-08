import { expect } from '@playwright/test'

export async function loginAsClient(page, account = 'E2E') {
  const username = process.env[`${account}_USERNAME`]
  const password = process.env[`${account}_PASSWORD`]

  if (!username || !password) {
    throw new Error(
      `Set ${account}_USERNAME and ${account}_PASSWORD to credentials for a dedicated E2E client account.`,
    )
  }

  await page.goto('/')
  await page.getByRole('button', { name: 'Perfil' }).click()
  await expect(page).toHaveURL(/\/realms\/atelie\/protocol\/openid-connect\/auth/)
  await page.locator('#username').fill(username)
  await page.locator('#password').fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()
  await expect(page).not.toHaveURL(/\/auth\/callback/)
}
