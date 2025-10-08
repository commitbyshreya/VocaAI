FROM node:18-bullseye-slim AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY tsconfig.json vitest.config.ts ./
COPY src ./src
COPY scripts ./scripts

RUN npm run build

FROM node:18-bullseye-slim

ENV NODE_ENV=production
WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/scripts ./scripts

CMD ["node", "dist/index.js"]
