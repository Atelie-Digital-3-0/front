import { test, expect } from '@playwright/test'

const username = process.env.E2E_USERNAME || 'cliente@atelie.dev'
const password = process.env.E2E_PASSWORD || 'dev123'

test('client completes account registration', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Perfil' }).click()

  await expect(page).toHaveURL(/\/realms\/atelie\/protocol\/openid-connect\/auth/)
  await page.locator('#username').fill(username)
  await page.locator('#password').fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()

  await expect(page).toHaveURL(/\/profile$/)
  await expect(page.getByRole('heading', { name: 'Complete seu cadastro' })).toBeVisible()

  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Cliente')
  await page.getByRole('textbox', { name: 'Sobrenome', exact: true }).fill('E2E')
  await page.getByRole('textbox', { name: 'CPF', exact: true }).fill('529.982.247-25')
  await page.getByRole('textbox', { name: 'Telefone', exact: true }).fill('(11) 99999-9999')
  await page.getByLabel('Data de nascimento', { exact: true }).fill('1990-05-20')
  await page.getByRole('textbox', { name: 'CEP', exact: true }).fill('01001-000')
  await page.getByRole('textbox', { name: 'Número', exact: true }).fill('100')
  await page.getByRole('textbox', { name: 'Rua', exact: true }).fill('Praça da Sé')
  await page.getByRole('textbox', { name: 'Complemento', exact: true }).fill('Apartamento E2E')
  await page.getByRole('textbox', { name: 'Bairro', exact: true }).fill('Sé')
  await page.getByRole('textbox', { name: 'Cidade', exact: true }).fill('São Paulo')
  await page.getByRole('textbox', { name: 'Estado (UF)', exact: true }).fill('SP')

  await page.getByRole('button', { name: 'Salvar cadastro' }).click()

  await expect(page).toHaveURL(/\/profile$/)
  await expect(page.getByText('Cadastro concluído.', { exact: true })).toBeVisible()
})
