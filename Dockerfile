# ---- build: compile the static site
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# The gateway URL is baked into the bundle at build time.
ARG VITE_API_BASE_URL=http://localhost:8000
# Microsoft Entra External ID: public identifiers only (the SPA is a public client with PKCE, so
# there is no secret to embed). Empty values build a frontend that shows "sign-in not configured".
ARG VITE_ENTRA_CLIENT_ID=""
ARG VITE_ENTRA_AUTHORITY=""
ARG VITE_ENTRA_API_SCOPE=""
# Development sign-in (local test identity provider); set only by compose.devauth.yaml.
ARG VITE_DEV_AUTH_URL=""
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL} \
    VITE_ENTRA_CLIENT_ID=${VITE_ENTRA_CLIENT_ID} \
    VITE_ENTRA_AUTHORITY=${VITE_ENTRA_AUTHORITY} \
    VITE_ENTRA_API_SCOPE=${VITE_ENTRA_API_SCOPE} \
    VITE_DEV_AUTH_URL=${VITE_DEV_AUTH_URL}
RUN npm run build

# ---- runtime: unprivileged nginx serving the bundle on port 8080
FROM nginxinc/nginx-unprivileged:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
