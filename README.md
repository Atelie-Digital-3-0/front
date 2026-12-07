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

## Verificações

```bash
npm test
npm run lint
npm run build
```

O build gera os arquivos de produção em `dist/`.
