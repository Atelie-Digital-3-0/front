import { test, expect } from '@playwright/test'

const username = process.env.E2E_USERNAME || 'cliente@atelie.dev'
const password = process.env.E2E_PASSWORD || 'dev123'

test('client updates personal data', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Perfil' }).click()

  await expect(page).toHaveURL(/\/realms\/atelie\/protocol\/openid-connect\/auth/)
  await page.locator('#username').fill(username)
  await page.locator('#password').fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()

  await expect(page).not.toHaveURL(/\/auth\/callback/)
  await page.goto('/profile')
  await expect(page.getByRole('heading', { name: 'Configurações do Perfil' })).toBeVisible()

  const firstName = page.getByRole('textbox', { name: 'Nome', exact: true })
  const lastName = page.getByRole('textbox', { name: 'Sobrenome', exact: true })
  const phone = page.getByRole('textbox', { name: 'Telefone', exact: true })
  const save = page.getByRole('button', { name: 'Salvar alterações' })

  const originalFirstName = await firstName.inputValue()
  const originalLastName = await lastName.inputValue()
  const originalPhone = await phone.inputValue()

  await firstName.fill(`Cliente ${Date.now()}`)
  await lastName.fill('E2E')
  await phone.fill('(11) 98888-7777')
  await save.click()

  await expect(page.getByText('Perfil atualizado.', { exact: true })).toBeVisible()

  await firstName.fill(originalFirstName)
  await lastName.fill(originalLastName)
  await phone.fill(originalPhone)
  await save.click()

  await expect(page.getByText('Perfil atualizado.', { exact: true })).toBeVisible()
})
