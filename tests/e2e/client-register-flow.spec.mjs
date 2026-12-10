import { test, expect } from '@playwright/test'

test('client opens and fills the Keycloak registration form', async ({ page }) => {
  await page.goto('/auth/sign-up')

  await expect(page).toHaveURL(
    /\/realms\/atelie\/protocol\/openid-connect\/registrations/,
  )

  await expect(
    page.getByRole('heading', { name: 'Register', exact: true }),
  ).toBeVisible()

  const email = 'alessandraaquino@gmail.com'

  await page
    .getByRole('textbox', { name: 'Email', exact: true })
    .fill(email)

  await page
    .getByRole('textbox', { name: 'First name', exact: true })
    .fill('Alessandra')

  await page
    .getByRole('textbox', { name: 'Last name', exact: true })
    .fill('Aquino')

  await page
    .getByRole('textbox', { name: 'Password', exact: true })
    .fill('Apresentacao@123')

  await page
    .getByRole('textbox', { name: 'Confirm password', exact: true })
    .fill('Apresentacao@123')

  await expect(
    page.getByRole('textbox', { name: 'Email', exact: true }),
  ).toHaveValue(email)

  await page
    .getByRole('button', { name: 'Register', exact: true })
    .click()

  await expect(page).not.toHaveURL(
    /\/realms\/atelie\/protocol\/openid-connect\/registrations/,
  )
})