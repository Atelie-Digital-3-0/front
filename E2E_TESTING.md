# Testes E2E do frontend

## Executar todos os testes

```
npm run test:e2e

```

## Executar alguns fluxos

### Autenticação e cadastro
```
npx playwright test tests/e2e/client-register-flow.spec.mjs --project=chromium --headed --workers=1
```

### Fluxo de compra
```
npx playwright test tests/e2e/client-checkout-real.spec.mjs --config=playwright.checkout-e2e.config.mjs --project=chromium --headed --workers=1
```

### Fluxo do artesão
```
npx playwright test tests/e2e/artisan-store-creation-live.spec.mjs --project=chromium --headed --workers=1 --config=playwright.live.config.mjs
```