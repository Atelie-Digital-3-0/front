import { test, expect } from '@playwright/test'
import { loginAsClient } from './support/client-auth.mjs'

test('client updates personal data', async ({ page }) => {
  await loginAsClient(page)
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

  await expect(page.getByText('Perfil atualizado.', { exact: true }).first()).toBeVisible()

  await firstName.fill(originalFirstName)
  await lastName.fill(originalLastName)
  await phone.fill(originalPhone)
  await save.click()

  await expect(page.getByText('Perfil atualizado.', { exact: true }).first()).toBeVisible()
})
