# Nestora Commerce · 东南亚跨境家居独立站

面向**中国跨境商家**的一套完整独立站系统：前台多语言商城 + 中文商家后台，
针对**新加坡 / 马来西亚 / 泰国 / 印尼**四个市场做了本地化（货币、税、支付、物流、地址、COD）。

开箱即用：`npm install && npm run setup && npm run dev`，浏览器打开 <http://localhost:3000> 就是一个
带 26 个商品、202 张历史订单的完整店铺。

---

## 1. 快速开始

```bash
npm install
```

```bash
npm run setup
```

```bash
npm run dev
```

| 入口 | 地址 | 账号 |
| --- | --- | --- |
| 前台 | <http://localhost:3000> | 按浏览器语言/来源国自动分流 |
| 后台 | <http://localhost:3000/admin> | `admin@nestora.shop` / `admin12345` |
| 运营账号 | 同上 | `ops@nestora.shop` / `ops12345` |

`npm run setup` = 生成 Prisma Client + 建表 + 导入演示数据。
想重来一遍：`npm run db:reset`。

---

## 2. 它解决了跨境卖家的哪些具体问题

| 问题 | 这套系统怎么做的 |
| --- | --- |
| 一个站卖四国，币种/价格全乱 | 金额一律以**当地货币最小单位整数**存储计算；印尼盾 0 位小数单独处理，不会出现 `Rp 129.000,00` |
| 汇率换算出来的价格很丑 | `charmPrice()` 自动收敛成 `S$23.90` / `Rp 428.900` 这类心理价位；也可在后台按市场手动定价覆盖 |
| 各国税制不同 | 每个市场独立配置税名与税率（SG GST 9% / MY LVG 10% / TH VAT 7% / ID PPN 11%），支持含税展示与免税额门槛 |
| 东南亚 COD 占比高、拒收多 | 内置货到付款：手续费、金额上限、按配送方式开关，并对每单打**风控分**（COD + 大额 + 手机号异常），后台高风险订单单独筛选 |
| 本地支付方式接不上 | PayNow / PromptPay / QRIS 走**真实 EMVCo 报文**生成收款码（CRC-16 校验通过），FPX / Touch'n Go / DANA / BCA VA / Atome 已建模；Stripe 适配器随时可切 |
| 地址格式各国不一样 | 泰国 77 府、印尼 38 省、马来 16 州内置下拉；新加坡 6 位邮编、印尼清关需要的 NIK 字段按市场自动出现 |
| 物流轨迹散在各家 | J&T / Ninja Van / Flash / KEX / JNE / SiCepat / Pos Laju / SingPost 的运单号格式与查询链接内置 |
| 不知道到底赚不赚钱 | 商品存采购成本，订单存成本快照，后台看板直接给 GMV / 客单价 / **毛利率** / 分市场拆分（统一折算人民币） |
| 多语言维护成本高 | 词典缺 key 自动回落英文；商品文案按语言分表，只填中英也能上线，泰/印尼/马来慢慢补 |

---

## 3. 市场与语言

URL 第一段就是市场，每种语言独立 URL，自带 hreflang：

| 市场 | 站点 | 货币 | 税 | 免邮 | COD |
| --- | --- | --- | --- | --- | --- |
| 🇸🇬 新加坡 | `/sg-en` `/sg-zh` | SGD | GST 9% | S$60 | 关闭 |
| 🇲🇾 马来西亚 | `/my-en` `/my-ms` `/my-zh` | MYR | LVG 10% | RM120 | 开启，RM3 手续费，上限 RM800 |
| 🇹🇭 泰国 | `/th-th` `/th-en` | THB | VAT 7% | ฿590 | 开启，฿20 手续费，上限 ฿5,000 |
| 🇮🇩 印尼 | `/id-id` `/id-en` | IDR | PPN 11% | Rp250.000 | 开启，Rp10.000 手续费，上限 Rp2.000.000 |

访问 `/` 时，`src/proxy.ts` 会读 `cf-ipcountry` / `x-vercel-ip-country` 与 `Accept-Language`
自动分流，用户手动切过市场后写 cookie 记住选择。

> 税率是按各国现行跨境 B2C 政策填的默认值，**上线前请与你的税务顾问确认**，
> 后台「市场与定价」可随时改。

---

## 4. 功能清单

### 前台（顾客端，5 种语言）

- 首页：Hero、按空间选购、精选/新品、本地支付展示、本地买家评价
- 分类页：排序、分页、分类横向导航
- 商品详情：多图、SKU 选择、库存提示、时效与免邮、评价、相关推荐、JSON-LD 结构化数据
- 购物车：数量增减、优惠码、免邮进度条
- 结算：按国家变化的地址表单、配送方式、支付方式，金额**全部由服务端计算**
- 支付：扫码（真实 EMVCo 报文 + QR 图）/ 跳转 / 货到付款
- 订单页与订单查询：物流轨迹、承运商官网直达
- 账户：注册登录、历史订单
- 政策页、搜索、订阅、sitemap / robots / hreflang

### 后台（商家端，中文）

- **经营看板**：GMV 与环比、订单数、客单价、毛利率、COD 占比、30 天趋势图、分市场表现、热销商品、低库存与高风险订单提醒
- **订单管理**：按状态/市场/风险筛选与搜索，详情页可标记收款、发货（自动生成运单与轨迹、扣减库存）、标记签收、退款、取消（自动释放库存占用）、内部备注，全程留操作日志
- **商品管理**：基础信息、5 语言文案、SKU 增删、分市场定价覆盖、跨境申报信息（HS 编码/申报品名/申报价值）
- **库存管理**：变体 × 仓库矩阵，改完回车即存，低库存筛选
- **客户**：按邮箱聚合的下单客户、累计消费、复购标记
- **优惠券**：百分比 / 固定金额 / 免运费，门槛与上限按人民币设置自动换算，可限定市场
- **市场与定价 / 物流方案 / 收款方式 / 设置**：全部可视化配置

---

## 5. 技术栈与目录

Next.js 16（App Router、Server Actions）· React 19 · TypeScript · Tailwind CSS 3 · Prisma 6 ·
SQLite（开发）/ PostgreSQL（生产）· jose + bcryptjs 鉴权 · qrcode 出图。**无付费依赖**。

```
prisma/
  schema.prisma        28 张表：市场/商品/库存/订单/支付/物流/营销/后台
  data/catalog.ts      演示商品库（改成你自己的选品即可）
  seed.ts              初始化：市场配置、物流、支付、仓库、优惠券、账号、演示订单
src/
  lib/
    markets.ts         市场 = 国家 × 语言，地理分流
    money.ts           最小单位整数运算、心理定价、含税拆分
    totals.ts          运费/优惠/税/COD 手续费 —— 唯一算钱的地方
    catalog.ts         商品查询、区域定价解析、多语言取值
    cart.ts orders.ts  购物车与下单/发货/退款/取消
    payments/          网关适配器（mock / stripe）+ EMVCo 报文构造
    shipping.ts        东南亚承运商与轨迹
    address.ts         各国地址表单差异（州省列表、邮编、手机号）
    product-art.ts     零依赖商品图生成器
  app/[market]/...     前台
  app/admin/...        后台
  app/api/...          购物车、结算、支付回调、图片
```

**改钱的逻辑只在 `src/lib/totals.ts`**，前台展示、结算报价、下单落库都调它，不会出现三处算法不一致。

---

## 6. 换成你自己的商品

1. 编辑 `prisma/data/catalog.ts`（分类 + 商品 + 评价），`npm run db:reset` 重新导入；
2. 或者直接在后台「商品管理 → 新建商品」一个个加；
3. 商品图：默认由 `/api/img` 按分类和主题色生成矢量图，**不依赖任何外链**。
   接自己的图床后，把 `ProductImage.url` 填上即可自动覆盖（`next.config.ts` 里加图床域名白名单）。

---

## 7. 上线部署

### 7.1 切换 PostgreSQL

```bash
node scripts/use-postgres.mjs
```

然后把 `.env` 的 `DATABASE_URL` 改成 `postgresql://user:pass@host:5432/dbname`，再执行
`npx prisma db push && npm run db:seed`。

### 7.2 Docker Compose（自带 Postgres）

```bash
AUTH_SECRET=$(openssl rand -base64 32) SITE_URL=https://yourdomain.com docker compose up -d --build
```

首次启动后初始化数据库：容器启动时会自动执行 `prisma db push`，并在**数据库为空**时导入初始数据，
无需手动操作。不希望容器自动改数据库结构时，设置 `SKIP_DB_INIT=1`。

### 7.3 Railway / Vercel / 其他平台

Railway：`node scripts/use-postgres.mjs` → 新建项目并添加 Postgres 服务 → web 服务设置
`DATABASE_URL=${{Postgres.DATABASE_URL}}`、`AUTH_SECRET`、`SITE_URL` / `NEXT_PUBLIC_SITE_URL`
→ `railway up`（走仓库里的 Dockerfile，启动时自动建表与灌数据）。

Vercel：推到 Git 后导入，构建命令 `npm run build`，配好环境变量即可。数据库用 Neon / Supabase / RDS 都行；
Vercel 不走 Dockerfile，需自行执行一次 `npx prisma db push` 与 `npm run db:seed`。

### 7.4 上线前必做

- [ ] `AUTH_SECRET` 换成 `openssl rand -base64 32` 的随机值
- [ ] 改掉 `admin@nestora.shop` / `ops@nestora.shop` 的默认密码
- [ ] `SITE_URL` / `NEXT_PUBLIC_SITE_URL` 指向真实域名（影响 sitemap 与 SEO）
- [ ] 配置真实收单密钥（见下），确认「模拟支付」按钮已消失
- [ ] 后台「市场与定价」核对汇率与税率
- [ ] 用真实商品与文案替换演示数据

---

## 8. 接真实支付与物流

### 支付

未配置任何密钥时运行在**演示网关**：生成格式真实的 PayNow / PromptPay / QRIS 收款码（可被银行 App 识别到金额与商户号），
但不会真正扣款，订单页提供「模拟支付」按钮走通全流程。

配置 `STRIPE_SECRET_KEY` 后自动切换成真实收单，`/api/payments/simulate` 同时**自动关闭**。

```env
STRIPE_SECRET_KEY=sk_live_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
PAYNOW_UEN=202412345K        # 新加坡收款 UEN
PROMPTPAY_ID=0812345678      # 泰国 PromptPay 手机号或税号
QRIS_NMID=ID1024312345678    # 印尼 QRIS 商户号
```

回调地址：`https://yourdomain.com/api/payments/webhook/stripe`

接其他网关（Airwallex、2C2P、Xendit、iPay88…）只需在 `src/lib/payments/index.ts`
实现 `PaymentGateway` 接口的三个方法，订单侧代码一行不用改。

> 生产环境请在 `StripeGateway.parseWebhook` 里打开签名校验（`STRIPE_WEBHOOK_SECRET`），
> 当前实现只解析报文，未验签。

### 物流

`src/lib/shipping.ts` 已内置各承运商运单号格式与查询链接。轨迹默认由本地模拟生成；
接 17Track / TrackingMore 后，把 `ShipmentEvent` 的写入换成 API 拉取即可，前台无需改动。

---

## 9. 常用命令

```bash
npm run dev          # 开发
npm run build        # 生产构建
npm run typecheck    # 类型检查
npm run db:studio    # 可视化查数据库
npm run db:reset     # 清库重来（会删除全部数据）
```

---

## 10. 已知边界

- 支付与物流默认走演示实现，接真实渠道见第 8 节；
- Stripe webhook 未验签，上线前需补上；
- 后台账号管理只做了列表展示，新增账号目前走 seed 或 Prisma Studio；
- 商品图为矢量生成，正式经营请换成实拍图；
- 演示数据里的税率、汇率、时效均为示例值，以你的实际情况为准。
