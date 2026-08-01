import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { getCustomerSession } from "@/lib/auth";
import { loadStore } from "@/lib/storefront";
import { AccountAuth } from "@/components/AccountAuth";
import { LogoutButton } from "@/components/LogoutButton";
import { formatMinor } from "@/lib/money";
import type { DictKey } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ market: string }>;
}): Promise<Metadata> {
  const { market } = await params;
  const store = await loadStore(market);
  return { title: store.t("account.title"), robots: { index: false } };
}

export default async function AccountPage({ params }: { params: Promise<{ market: string }> }) {
  const { market: marketSlug } = await params;
  const store = await loadStore(marketSlug);
  const { market, region, t, href } = store;

  const session = await getCustomerSession();

  if (!session) {
    return (
      <div className="container-x py-14 lg:py-20">
        <h1 className="mb-8 text-center font-display text-[30px] tracking-tight">
          {t("account.title")}
        </h1>
        <AccountAuth
          marketSlug={market.slug}
          labels={{
            login: t("account.login"),
            register: t("account.register"),
            name: t("checkout.name"),
            email: t("checkout.email"),
            password: t("account.password"),
            error: t("common.error"),
            taken: t("common.error"),
            invalid: t("common.error"),
          }}
        />
      </div>
    );
  }

  const orders = await prisma.order.findMany({
    where: { OR: [{ customerId: session.sub }, { email: session.email }] },
    orderBy: { placedAt: "desc" },
    take: 20,
    include: { items: { take: 3 } },
  });

  return (
    <div className="container-x max-w-3xl py-10 lg:py-14">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[30px] tracking-tight">{t("account.title")}</h1>
          <p className="mt-1 text-[14px] text-ink-500">
            {session.name} · {session.email}
          </p>
        </div>
        <LogoutButton label={t("account.logout")} />
      </div>

      <h2 className="mb-3 font-display text-[20px]">{t("account.orders")}</h2>
      {orders.length === 0 ? (
        <p className="rounded-2xl bg-white p-8 text-center text-ink-500">{t("account.noOrders")}</p>
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link
                href={href(`/order/${o.number}`)}
                className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 transition hover:shadow-card"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-medium">{o.number}</p>
                  <p className="text-[13px] text-ink-500">
                    {o.placedAt.toISOString().slice(0, 10)} ·{" "}
                    {o.items.map((i) => i.nameSnapshot).join(", ")}
                    {o.items.length >= 3 ? "…" : ""}
                  </p>
                </div>
                <span className="chip bg-clay-100 text-ink-700">
                  {t(`status.${o.status}` as DictKey)}
                </span>
                <span className="text-[15px] font-semibold">
                  {formatMinor(o.totalMinor, {
                    currency: o.currency,
                    symbol: region.symbol,
                    decimals: o.decimals,
                    symbolPrefix: region.symbolPrefix,
                    thousandSep: region.thousandSep,
                    decimalSep: region.decimalSep,
                  })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
