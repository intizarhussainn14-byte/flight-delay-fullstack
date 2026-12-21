# Build the Angular production bundle.
FROM node:24-alpine AS build

# Stop the Angular CLI from asking about analytics during the build.
ENV NG_CLI_ANALYTICS=false

WORKDIR /app

# Install exact dependency versions from package-lock.json.
COPY package*.json ./
RUN npm ci

COPY . .
RUN npx ng build --configuration production,docker

# Serve only the built files.
FROM nginx:stable-alpine

# Makes the container's DNS server available to the configuration template.
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1

COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1/
