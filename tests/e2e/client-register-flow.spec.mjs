import { test, expect } from '@playwright/test'
import { randomBytes } from 'node:crypto'

test('client opens and fills the Keycloak registration form', async ({ page }) => {
  await page.goto('/auth/sign-up')

  await expect(page.getByRole('heading', { name: 'Criar conta' })).toBeVisible()
  const registrationPagePromise = page.context().waitForEvent('page')
  await page.getByRole('button', { name: 'Continuar cadastro' }).click()
  const registrationPage = await registrationPagePromise

  await expect(registrationPage).toHaveURL(
    /\/realms\/atelie\/protocol\/openid-connect\/registrations/,
  )

  await expect(
    registrationPage.getByRole('heading', { name: 'Register', exact: true }),
  ).toBeVisible()

  const suffix = randomBytes(6).toString('hex')
  const email = `cliente-e2e-${suffix}@atelie.test`

  await registrationPage
    .getByRole('textbox', { name: 'Email', exact: true })
    .fill(email)

  await registrationPage
    .getByRole('textbox', { name: 'First name', exact: true })
    .fill('Cliente')

  await registrationPage
    .getByRole('textbox', { name: 'Last name', exact: true })
    .fill('E2E')

  await registrationPage
    .getByRole('textbox', { name: 'Password', exact: true })
    .fill('Apresentacao@123')

  await registrationPage
    .getByRole('textbox', { name: 'Confirm password', exact: true })
    .fill('Apresentacao@123')

  await expect(
    registrationPage.getByRole('textbox', { name: 'Email', exact: true }),
  ).toHaveValue(email)

  await registrationPage
    .getByRole('button', { name: 'Register', exact: true })
    .click()

  await expect(registrationPage).not.toHaveURL(
    /\/realms\/atelie\/protocol\/openid-connect\/registrations/,
  )
})
