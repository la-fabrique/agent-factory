FROM node:24.11-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY public ./public
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.30.3-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
# The deployment's settings, written into /config.json when the container starts: the root file system stays read-only.
# Given at start: OIDC_AUTHORITY, the identity server the page signs in with; OIDC_CLIENT_ID or EVALUATOR_UI_URL to
# override.
COPY config.json.template /etc/nginx/templates/config.json.template
ENV NGINX_ENVSUBST_OUTPUT_DIR=/tmp OIDC_CLIENT_ID=factory-ui EVALUATOR_UI_URL=""
COPY --from=build /app/dist /usr/share/nginx/html
