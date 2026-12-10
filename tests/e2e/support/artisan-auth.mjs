import { loginAsClient } from './client-auth.mjs'

function artisanAccessToken() {
  const claims = { realm_access: { roles: ['CLIENT', 'ARTISAN'] } }
  return `e30.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.e2e`
}

export async function loginAsArtisan(page, account = 'E2E') {
  await page.route('**/realms/atelie/protocol/openid-connect/token', async route => {
    if (!route.request().postData()?.includes('grant_type=authorization_code')) {
      return route.continue()
    }

    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        access_token: artisanAccessToken(),
        refresh_token: 'e2e-artisan-refresh',
        expires_in: 300,
      }),
    })
  })

  await page.route('**/api/accounts/me', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      first_name: 'Artesã',
      last_name: 'E2E',
      email: 'cliente@atelie.dev',
      profile_image_url: null,
    }),
  }))

  await loginAsClient(page, account)
}
