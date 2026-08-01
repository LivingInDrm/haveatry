// 仅在数据库为空时导入初始数据（幂等，重复部署不会重复写入）。
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
let empty = false;
try {
  empty = (await prisma.region.count()) === 0;
} finally {
  await prisma.$disconnect();
}

if (empty) {
  console.log("→ 数据库为空，导入初始数据");
  await import("./seed.mjs");
} else {
  console.log("✓ 数据库已初始化，跳过 seed");
}
