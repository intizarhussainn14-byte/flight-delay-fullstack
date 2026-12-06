FROM node:24-alpine

# Stop the Angular CLI from asking about analytics during the build.
ENV NG_CLI_ANALYTICS=false

WORKDIR /app

# Install exact dependency versions from package-lock.json.
COPY package*.json ./
RUN npm ci

COPY . .

EXPOSE 4200

# 0.0.0.0 makes the dev server reachable from outside the container.
CMD ["npx", "ng", "serve", "--host", "0.0.0.0", "--port", "4200"]
