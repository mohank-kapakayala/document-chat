FROM node:26-slim
RUN corepack enable && mkdir /app && chown node:node /app
WORKDIR /app
# Run as an unprivileged user; it also owns the embedding model cache under node_modules.
USER node
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod \
  && mkdir -p node_modules/@huggingface/transformers/.cache
COPY --chown=node:node src ./src
COPY --chown=node:node scripts ./scripts
COPY --chown=node:node migrations ./migrations
EXPOSE 4000
# Apply pending migrations, then serve.
CMD ["sh", "-c", "node scripts/migrate.ts && node src/server.ts"]
