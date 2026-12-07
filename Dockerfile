FROM node:22-alpine AS deps

WORKDIR /app

COPY package.json package-lock.json ./
COPY prisma ./prisma

RUN npm ci


FROM node:22-alpine AS builder

WORKDIR /app

ARG NEXT_PUBLIC_APP_URL
ARG EXT_PUBLIC_APP_URL
ARG APP_DOMAIN
ARG DATABASE_URL

ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV EXT_PUBLIC_APP_URL=$EXT_PUBLIC_APP_URL
ENV APP_DOMAIN=$APP_DOMAIN
ENV DATABASE_URL=$DATABASE_URL
ENV NEXT_TELEMETRY_DISABLED=1

RUN node -e "console.log({APP_URL:process.env.APP_URL,NEXT_PUBLIC_APP_URL:process.env.NEXT_PUBLIC_APP_URL,EXT_PUBLIC_APP_URL:process.env.EXT_PUBLIC_APP_URL,NEXTAUTH_URL:process.env.NEXTAUTH_URL,DATABASE_URL:process.env.DATABASE_URL ? 'set' : 'missing'})"
COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN npx prisma generate
RUN npm run build


FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3001
ENV HOSTNAME=0.0.0.0

RUN addgroup -g 1001 nodejs
RUN adduser -u 1001 -G nodejs -S nextjs

COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

RUN mkdir -p /uploads
RUN chown -R nextjs:nodejs /app /uploads

USER nextjs

EXPOSE 3001

CMD ["node", "server.js"]
 