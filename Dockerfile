# ---------- 依赖 ----------
FROM node:22-alpine AS deps
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app
COPY package.json package-lock.json* ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund

# ---------- 构建 ----------
FROM node:22-alpine AS builder
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV BUILD_STANDALONE=1
# 构建期不连数据库，占位 URL 即可；运行时以真实 DATABASE_URL 为准
ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
RUN npx prisma generate && npm run build
# 把 seed 脚本打成单文件 ESM，运行镜像里无需 tsx / 开发依赖
RUN npx esbuild prisma/seed.ts --bundle --platform=node --format=esm \
    --target=node22 --outfile=dist/seed.mjs --external:@prisma/client

# ---------- Prisma CLI（运行时 db push 用，独立安装以带齐自身依赖）----------
FROM node:22-alpine AS prismacli
RUN apk add --no-cache libc6-compat openssl
WORKDIR /pc
RUN npm init -y > /dev/null 2>&1 && npm i --no-audit --no-fund prisma@6.19.3

# ---------- 运行 ----------
FROM node:22-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# 迁移与初始化数据需要 schema 与 prisma CLI
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=prismacli /pc/node_modules ./prisma-cli/node_modules
# 启动时自动建表 + 首次导入数据
COPY --from=builder /app/dist/seed.mjs ./scripts/seed.mjs
COPY scripts/seed-if-empty.mjs scripts/start.sh ./scripts/

USER nextjs
EXPOSE 3000

# 启动流程：prisma db push → 空库则 seed → next standalone server
# 若不希望容器自动改数据库结构，设置 SKIP_DB_INIT=1
CMD ["sh", "scripts/start.sh"]
