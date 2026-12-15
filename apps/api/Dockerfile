FROM node:20-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json* ./
COPY apps/api/package.json apps/api/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
COPY packages/email-templates/package.json packages/email-templates/package.json
COPY packages/church-config/package.json packages/church-config/package.json
RUN npm install
COPY . .
RUN npm run --workspace=apps/api prisma:generate
RUN npm run build --workspace=apps/api

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /repo/node_modules ./node_modules
# node_modules/@churchos/church-config links to ../../packages/church-config.
COPY --from=build /repo/packages/church-config ./packages/church-config
COPY --from=build /repo/apps/api/dist ./dist
COPY --from=build /repo/apps/api/prisma ./prisma
COPY --from=build /repo/apps/api/package.json ./package.json
COPY --from=build /repo/apps/api/tsconfig.json ./tsconfig.json
EXPOSE 3003
CMD ["node", "dist/main.js"]
