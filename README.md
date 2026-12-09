# Ateliê Digital — frontend

Aplicação web do marketplace Ateliê Digital, construída com React, TypeScript, Vite e Tailwind CSS. Clientes podem navegar pelo catálogo, comprar e acompanhar pedidos. Artesãos podem gerenciar loja, produtos, pedidos e carteira.

## Requisitos

- Node.js compatível com Vite 8
- Backend e Keycloak acessíveis para usar as funcionalidades integradas

## Desenvolvimento local

```bash
cp .env.example .env
npm ci
npm run dev
```

O Vite serve a aplicação em `http://localhost:5173`. Por padrão, encaminha `/api` para `http://localhost:8080` e as rotas do Keycloak para `http://localhost:8180`. Ajuste `VITE_API_PROXY_TARGET` e `VITE_KEYCLOAK_PROXY_TARGET` em `.env` se esses serviços estiverem em outros endereços. `VITE_API_BASE_URL` pode ser usado quando a API não deve passar pelo proxy local.

O arquivo `.env` é local e ignorado pelo Git. Use `.env.example` como referência para as demais variáveis.

## Testes E2E

Os testes E2E usam o Keycloak e a API locais configurados no Vite. Preencha no `.env` `E2E_USERNAME` e `E2E_PASSWORD` com uma conta de cliente exclusiva de testes; nunca use uma conta de produção ou pessoal. O teste de cadastro incompleto cria uma conta temporária pelo Admin API do Keycloak, marca o e-mail como verificado, atribui `CLIENT` e remove a conta e os dados locais gerados ao terminar. O script só permite Keycloak em loopback e remove no banco apenas o usuário E2E que ele próprio criou.

Execute um fluxo com:

```bash
npm run test:e2e -- tests/e2e/client-cart.spec.mjs
```

O teste do carrinho exige a conta E2E com carrinho vazio no início e remove seus itens ao terminar, inclusive quando falha após iniciar o fluxo. Ele não apaga dados encontrados antes do cenário. Mantenha os workers serializados quando a mesma conta for usada por mais de um teste. A busca de produto depende de o catálogo local ter um produto comprável correspondente a `laço`. O cenário de cadastro incompleto requer Docker Compose e o PostgreSQL local do `Atelie-Digital` para limpar somente os dados vinculados à conta temporária.

## Verificações

```bash
npm test
npm run lint
npm run build
```

O build gera os arquivos de produção em `dist/`.
