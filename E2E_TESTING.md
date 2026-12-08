# Frontend E2E testing

## Services

Start the frontend with `npm run dev` and start the Spring Boot, Keycloak, PostgreSQL, Redis, RabbitMQ, and MinIO stack from `Atelie-Digital`.

The login test uses the development Keycloak realm:

- Username: `cliente@atelie.dev`
- Password: `dev123`
- Base URL: `http://localhost:5173`
- Keycloak: `http://localhost:8180`
- Spring Boot API: `http://localhost:8080`

Credentials and URLs can be overridden for local and homolog environments:

```bash
E2E_BASE_URL=http://localhost:5173 \
E2E_USERNAME=cliente@atelie.dev \
E2E_PASSWORD=dev123 \
npm run test:e2e
```

## Isolation

- Do not run mutation scenarios against production.
- Prefer a dedicated test database and reset test data before and after the suite.
- Generate unique names and identifiers for each scenario.
- Run mutating tests serially and never share mutable records between workers.
- Use fixed development users only for login scenarios; create scenario-specific application data from setup hooks.

The account-completion scenario provisions a temporary, email-verified `CLIENT` in the local Keycloak realm through its Admin API. It also removes the local account row and Keycloak user after the test. The setup is restricted to loopback Keycloak URLs and requires Docker Compose with the local PostgreSQL service running. No manual user creation or email confirmation is required.
