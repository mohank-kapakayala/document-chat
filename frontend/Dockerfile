FROM node:26-slim
RUN corepack enable && mkdir /app && chown node:node /app
WORKDIR /app
USER node
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY --chown=node:node . .
# Rewrites to the API are resolved at build time.
ARG API_ORIGIN=http://localhost:4000
ENV API_ORIGIN=$API_ORIGIN
RUN pnpm build
EXPOSE 3000
CMD ["pnpm", "start"]
