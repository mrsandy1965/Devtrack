# One image holds the API and the built client.
FROM node:22-alpine AS build
WORKDIR /app
COPY client/package*.json client/
COPY server/package*.json server/
RUN npm ci --prefix client && npm ci --prefix server
COPY shared shared
COPY client client
COPY server server
RUN npm run build --prefix client && npm run build --prefix server && npm prune --omit=dev --prefix server

FROM node:22-alpine
ENV NODE_ENV=production CLIENT_DIST=/app/client/dist PORT=3000
WORKDIR /app
COPY --from=build /app/server/package.json server/
COPY --from=build /app/server/node_modules server/node_modules
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/client/dist client/dist
USER node
EXPOSE 3000
HEALTHCHECK CMD wget -qO- http://127.0.0.1:$PORT/api/health || exit 1
CMD ["node", "server/dist/server/index.js"]
