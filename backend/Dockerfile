# syntax=docker/dockerfile:1

# ---- base: shared deps layer ----
FROM node:20-alpine AS base
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install

# ---- development: hot-reload, source is bind-mounted at runtime ----
FROM base AS development
COPY . .
EXPOSE 3000
CMD ["npm", "run", "start:dev"]

# ---- build: compile to dist/ ----
FROM base AS build
COPY . .
RUN npm run build

# ---- production: slim runtime ----
FROM node:20-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json* ./
RUN npm install --omit=dev
COPY --from=build /app/dist ./dist
# migrations/seeds are TS-compiled into dist; entrypoint runs migrations then starts
EXPOSE 3000
CMD ["node", "dist/main.js"]
