#!/usr/bin/env node
/**
 * 把 Prisma datasource 从 SQLite 切换到 PostgreSQL（上线前执行一次）。
 *
 *   node scripts/use-postgres.mjs
 *   # 然后在 .env 里把 DATABASE_URL 改成 postgresql://...
 *   npx prisma db push && npm run db:seed
 *
 * 加 --revert 可切回 SQLite（本地开发用）。
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const schemaPath = join(root, "prisma", "schema.prisma");

const revert = process.argv.includes("--revert");
const from = revert ? "postgresql" : "sqlite";
const to = revert ? "sqlite" : "postgresql";

const schema = readFileSync(schemaPath, "utf8");
const needle = `provider = "${from}"`;

if (!schema.includes(needle)) {
  console.log(`ℹ️  schema.prisma 已经是 ${to}，无需修改。`);
  process.exit(0);
}

writeFileSync(schemaPath, schema.replace(needle, `provider = "${to}"`));
console.log(`✅ datasource provider: ${from} → ${to}`);
console.log(
  revert
    ? '下一步：把 .env 的 DATABASE_URL 改回 "file:./dev.db"，然后 npx prisma db push'
    : "下一步：\n  1) 在 .env 里设置 DATABASE_URL=postgresql://user:pass@host:5432/dbname\n  2) npx prisma db push\n  3) npm run db:seed   # 首次部署导入基础配置与演示数据",
);
