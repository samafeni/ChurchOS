FROM node:20-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json* ./
COPY apps/web/package.json apps/web/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
COPY packages/church-config/package.json packages/church-config/package.json
RUN npm install
COPY . .
# NEXT_PUBLIC_* vars must be real ENV vars at build time — Next.js inlines
# them into the client bundle during `next build`, so they can't be
# supplied later via env_file at container runtime like server-only vars.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_BUNNY_LIBRARY_ID
# Which church this website is for (packages/church-config). Carlisle if unset.
ARG NEXT_PUBLIC_CHURCH_ID=carlisle
ENV NEXT_PUBLIC_CHURCH_ID=${NEXT_PUBLIC_CHURCH_ID}
# Only this church's photos go into its website: for any church but
# Carlisle, church 1's photos (the files directly in public/images) are
# removed, keeping the shared RCCG seal and the church's own folder.
RUN if [ "$NEXT_PUBLIC_CHURCH_ID" != "carlisle" ]; then \
      find apps/web/public/images -maxdepth 1 -type f ! -name 'rccg-logo.png' -delete; \
    fi
# Full address of the API container. Used for the /api proxy (baked into
# the build) and for server-side page rendering.
ARG API_PROXY_TARGET
ENV API_INTERNAL_URL=${API_PROXY_TARGET}
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_BUNNY_LIBRARY_ID=${NEXT_PUBLIC_BUNNY_LIBRARY_ID}
RUN npm run build --workspace=apps/web

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ARG NEXT_PUBLIC_CHURCH_ID=carlisle
ENV NEXT_PUBLIC_CHURCH_ID=${NEXT_PUBLIC_CHURCH_ID}
ARG API_PROXY_TARGET
ENV API_INTERNAL_URL=${API_PROXY_TARGET}
COPY --from=build /repo/apps/web/.next ./.next
COPY --from=build /repo/apps/web/public ./public
COPY --from=build /repo/apps/web/package.json ./package.json
# next start reads image sizes (and other settings) from here at runtime.
# Without it, every resized photo is refused with a 400.
COPY --from=build /repo/apps/web/next.config.js ./next.config.js
COPY --from=build /repo/node_modules ./node_modules
EXPOSE 3002
CMD ["npm", "run", "start"]
