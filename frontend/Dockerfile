# syntax=docker/dockerfile:1

FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Public API origin baked into the static bundle at build time.
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM nginxinc/nginx-unprivileged:alpine AS runtime
USER root
RUN mkdir -p /etc/nginx/snippets && chown 101:0 /etc/nginx/snippets
USER 101
# The image renders /etc/nginx/templates/*.template with envsubst on start.
ENV NGINX_ENVSUBST_OUTPUT_DIR=/etc/nginx/snippets \
    CSP_CONNECT_SRC="'self' https:"
COPY nginx/security-headers.conf.template /etc/nginx/templates/security-headers.conf.template
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/ || exit 1
