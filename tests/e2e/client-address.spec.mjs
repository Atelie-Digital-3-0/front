import { test, expect } from '@playwright/test'

const username = process.env.E2E_USERNAME || 'cliente@atelie.dev'
const password = process.env.E2E_PASSWORD || 'dev123'

test('client adds and deletes an address', async ({ page }) => {
  const street = `Rua E2E ${Date.now()}`

  await page.goto('/')
  await page.getByRole('button', { name: 'Perfil' }).click()

  await expect(page).toHaveURL(/\/realms\/atelie\/protocol\/openid-connect\/auth/)
  await page.locator('#username').fill(username)
  await page.locator('#password').fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()

  await expect(page).not.toHaveURL(/\/auth\/callback/)
  await page.goto('/profile/address')
  await page.getByRole('button', { name: 'Adicionar novo endereço' }).click()

  await page.getByRole('textbox', { name: 'CEP', exact: true }).fill('01001-000')
  await page.getByRole('textbox', { name: 'Número', exact: true }).fill('100')
  await page.getByRole('textbox', { name: 'Rua', exact: true }).fill(street)
  await page.getByRole('textbox', { name: 'Complemento', exact: true }).fill('E2E')
  await page.getByRole('textbox', { name: 'Bairro', exact: true }).fill('Sé')
  await page.getByRole('textbox', { name: 'Cidade', exact: true }).fill('São Paulo')
  await page.getByRole('textbox', { name: 'Estado (UF)', exact: true }).fill('SP')

  await page.getByRole('button', { name: 'Salvar endereço' }).click()

  await expect(page.getByText(`${street}, 100`, { exact: true })).toBeVisible()

  const row = page.getByRole('row').filter({ hasText: street })
  await row.getByRole('button', { name: 'Excluir' }).click()
  const deleteModal = page
  .getByRole('heading', { name: 'Excluir endereço' })
  .locator('xpath=../..')

await deleteModal
  .getByRole('button', { name: 'Excluir', exact: true })
  .click()

  await expect(page.getByText(`${street}, 100`, { exact: true })).toHaveCount(0)
})
