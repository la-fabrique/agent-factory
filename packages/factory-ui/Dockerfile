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
# The address of the evaluator, written into /config.json when the container starts: the root file system stays read-only.
COPY config.json.template /etc/nginx/templates/config.json.template
ENV NGINX_ENVSUBST_OUTPUT_DIR=/tmp EVALUATOR_UI_URL=""
COPY --from=build /app/dist /usr/share/nginx/html
