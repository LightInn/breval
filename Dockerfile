FROM node:26.15.1-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH="$PNPM_HOME:$PATH"
WORKDIR /app
RUN npm install --global pnpm@12.31.0

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# Pages are prerendered from the CMS, so the build needs the same variables as the running site.
# They stay in this stage: nothing below copies them into the released image.
ARG PAYLOAD_SECRET DATABASE_URL NEXT_PUBLIC_SITE_URL
ARG S3_BUCKET S3_ENDPOINT S3_PUBLIC_ENDPOINT S3_ACCESS_KEY_ID S3_ACCESS_SECRET
# A local SQLite file starts empty here; a real database is only migrated when the container starts.
RUN case "$DATABASE_URL" in file:*) pnpm cms:migrate ;; esac && pnpm build
RUN pnpm prune --prod

FROM base AS release
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/src ./src
COPY --from=build --chown=node:node /app/package.json /app/tsconfig.json /app/next.config.mjs ./
RUN mkdir -p .data/media && chown -R node:node .data
USER node
EXPOSE 3000
# Without pnpm: it would try to write a lockfile in /app, which the node user cannot do.
CMD ["sh", "-c", "node node_modules/payload/bin.js migrate && exec node node_modules/next/dist/bin/next start"]
