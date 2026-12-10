FROM node:24-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

FROM base AS dev
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

FROM base AS build
ARG VITE_KEYCLOAK_URL=http://ateliedigital.dev.br
ARG VITE_KEYCLOAK_REALM=atelie
ARG VITE_KEYCLOAK_CLIENT_ID=atelie-web
ARG VITE_MELHORENVIO_SANDBOX_SIMULATION=false
ENV VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL \
    VITE_KEYCLOAK_REALM=$VITE_KEYCLOAK_REALM \
    VITE_KEYCLOAK_CLIENT_ID=$VITE_KEYCLOAK_CLIENT_ID \
    VITE_MELHORENVIO_SANDBOX_SIMULATION=$VITE_MELHORENVIO_SANDBOX_SIMULATION
RUN npm run build

FROM node:24-alpine AS prod
WORKDIR /app
ENV NODE_ENV=production PORT=4173
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node server.mjs ./server.mjs
USER node
EXPOSE 4173
CMD ["node", "server.mjs"]
