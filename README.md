# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

## Observabilidade (Grafana Faro / RUM)

A telemetria do browser fica em `src/observability/` e é desligada por padrão: sem `VITE_OBS_FARO_URL` nada é carregado nem enviado.

| Variável | Uso |
|---|---|
| `VITE_OBS_FARO_URL` | Endpoint do coletor Faro no Alloy da stack de observabilidade (ex.: `http://localhost:12347/collect`). |
| `VITE_OBS_FARO_API_KEY` | Mesmo valor de `FARO_API_KEY` da stack. |
| `VITE_OBS_ENVIRONMENT` | `dev`, `staging` ou `prod` (padrão: `prod` no build e `dev` no `npm run dev`). |
| `VITE_OBS_FARO_SAMPLE_RATE` | Fração de sessões amostradas, de `0` a `1` (padrão `1`). |

O que é enviado: Web Vitals, exceções JS, `console.warn`/`console.error`, cada chamada da API (`api_request`, com método, rota-modelo como `/api/products/:id`, status e duração), eventos de negócio (domínio `atelie`) e traces das chamadas `fetch` com `traceparent` propagado ao `atelie-core`.

Privacidade (LGPD): `privacy.ts` remove CPF, CNPJ, e-mail, JWT, Bearer e valores de query string de todo item antes do envio, e IDs nunca viram dimensão. O usuário é identificado só pelo perfil (`anonymous`, `customer` ou `artisan`). O Alloy aplica a mesma redação como segunda camada.

Os dashboards ficam no repositório `observability` (07 · Frontend RUM e 11 · Frontend atelie-web). Os testes das funções de privacidade e do observador da API rodam com `npm test`.
