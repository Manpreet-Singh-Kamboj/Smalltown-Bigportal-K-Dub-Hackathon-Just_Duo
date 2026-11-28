# One Node service: the Fastify API serves the built React app too.
FROM node:22-slim
WORKDIR /app

# Install everything (the server runs TypeScript through tsx, so dev tools stay).
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000
# Apply database migrations (core and enabled modules), then start.
CMD ["sh", "-c", "npm run db:migrate && npm run start"]
