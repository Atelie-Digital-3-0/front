import { test, expect } from '@playwright/test'
import { randomInt } from 'node:crypto'
import { loginAsClient } from './support/client-auth.mjs'
import { cleanupIncompleteClient, prepareIncompleteClient } from './support/incomplete-client.mjs'

function newCpf() {
  const digits = Array.from({ length: 9 }, () => randomInt(0, 10))
  const checkDigit = length => {
    const sum = digits.slice(0, length).reduce((total, digit, index) => total + digit * (length + 1 - index), 0)
    const remainder = (sum * 10) % 11
    return remainder === 10 ? 0 : remainder
  }
  digits.push(checkDigit(9))
  digits.push(checkDigit(10))
  const value = digits.join('')
  return value.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
}

test.beforeEach(async () => {
  await prepareIncompleteClient()
})

test.afterEach(async () => {
  await cleanupIncompleteClient()
})

test('client completes account registration', async ({ page }) => {
  await loginAsClient(page, 'E2E_INCOMPLETE')
  await expect(page).toHaveURL(/\/profile$/)
  await expect(page.getByRole('heading', { name: 'Complete seu cadastro' })).toBeVisible()

  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Cliente')
  await page.getByRole('textbox', { name: 'Sobrenome', exact: true }).fill('E2E')
  await page.getByRole('textbox', { name: 'CPF', exact: true }).fill(newCpf())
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
