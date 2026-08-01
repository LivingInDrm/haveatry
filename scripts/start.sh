#!/bin/sh
# 生产容器启动脚本：先对齐数据库结构，必要时导入初始数据，再启动 Next.js。
set -e

if [ -n "$DATABASE_URL" ] && [ "$SKIP_DB_INIT" != "1" ]; then
  echo "→ 同步数据库结构 (prisma db push)"
  node prisma-cli/node_modules/prisma/build/index.js db push \
    --schema=prisma/schema.prisma --skip-generate --accept-data-loss

  echo "→ 检查初始数据"
  node scripts/seed-if-empty.mjs || echo "⚠️  初始数据导入失败，已跳过（可稍后手动执行）"
fi

exec node server.js
