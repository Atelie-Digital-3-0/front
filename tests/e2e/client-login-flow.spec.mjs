import { test, expect } from '@playwright/test'
import { loginAsClient } from './support/client-auth.mjs'

test('client can sign in through Keycloak', async ({ page }) => {
  await loginAsClient(page)
  await expect(page.getByRole('button', { name: 'Perfil' })).toBeVisible()
})
