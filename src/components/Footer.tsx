import Link from "next/link";
import { prisma } from "@/lib/db";
import { NewsletterForm } from "@/components/NewsletterForm";
import { MARKETS, REGION_META } from "@/lib/markets";
import { CARRIERS } from "@/lib/shipping";
import type { StoreContext } from "@/lib/storefront";

export async function Footer({ store }: { store: StoreContext }) {
  const { market, region, t, href } = store;
  const brand = process.env.NEXT_PUBLIC_SITE_NAME || "Nestora";

  const payments = await prisma.paymentMethod.findMany({
    where: { regionId: region.id, active: true },
    orderBy: { sortOrder: "asc" },
  });
  const carriers = CARRIERS.filter((c) => c.regions.includes(market.region)).slice(0, 4);

  return (
    <footer className="mt-20 bg-ink-900 text-clay-100">
      <div className="container-x py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <p className="font-display text-[24px] font-semibold text-white">{brand}</p>
            <p className="mt-2 max-w-sm text-[14px] text-clay-200/80">{t("brand.tagline")}</p>

            <div className="mt-6 max-w-md">
              <p className="text-[15px] font-medium text-white">
                {t("footer.newsletter", { pct: 10 })}
              </p>
              <p className="mb-3 mt-1 text-[13px] text-clay-200/70">{t("footer.newsletterBody")}</p>
              <NewsletterForm
                placeholder={t("footer.emailPlaceholder")}
                cta={t("footer.subscribe")}
                done={t("footer.subscribed")}
                regionCode={market.region}
                locale={market.locale}
              />
            </div>
          </div>

          <div>
            <p className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-white/90">
              {t("footer.helpCol")}
            </p>
            <ul className="space-y-2 text-[14px] text-clay-200/80">
              <li><Link href={href("/track")} className="hover:text-white">{t("nav.track")}</Link></li>
              <li><Link href={href("/pages/shipping")} className="hover:text-white">{t("footer.shipping")}</Link></li>
              <li><Link href={href("/pages/returns")} className="hover:text-white">{t("footer.returns")}</Link></li>
              <li><Link href={href("/pages/faq")} className="hover:text-white">{t("footer.faq")}</Link></li>
            </ul>
          </div>

          <div>
            <p className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-white/90">
              {t("footer.company")}
            </p>
            <ul className="space-y-2 text-[14px] text-clay-200/80">
              <li><Link href={href("/pages/about")} className="hover:text-white">{t("footer.about")}</Link></li>
              <li><Link href={href("/c/all")} className="hover:text-white">{t("nav.all")}</Link></li>
              <li><Link href={href("/account")} className="hover:text-white">{t("account.title")}</Link></li>
              {region.supportPhone && (
                <li className="pt-1 text-clay-200/60">
                  {region.supportChannel}: {region.supportPhone}
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10 grid gap-6 border-t border-white/10 pt-8 md:grid-cols-2">
          <div>
            <p className="mb-2 text-[12px] uppercase tracking-wide text-clay-200/60">
              {t("footer.payments")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {payments.map((p) => (
                <span
                  key={p.id}
                  className="chip border border-white/15 bg-white/5 text-clay-100"
                  title={p.nameEn}
                >
                  <span aria-hidden>{p.icon}</span>
                  {p.nameEn}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-[12px] uppercase tracking-wide text-clay-200/60">
              {t("usp.delivery")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {carriers.map((c) => (
                <span key={c.code} className="chip border border-white/15 bg-white/5 text-clay-100">
                  {c.nameEn}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-6 text-[12px] text-clay-200/60">
          <span>
            © {new Date().getFullYear()} {brand}. {t("footer.rights")}
          </span>
          <Link href={href("/pages/terms")} className="hover:text-white">{t("footer.terms")}</Link>
          <Link href={href("/pages/privacy")} className="hover:text-white">{t("footer.privacy")}</Link>

          <div className="ml-auto flex flex-wrap gap-2">
            {MARKETS.filter((m) => m.primary).map((m) => (
              <Link
                key={m.slug}
                href={`/${m.slug}`}
                className={m.slug === market.slug ? "text-white" : "hover:text-white"}
              >
                {REGION_META[m.region].flag} {REGION_META[m.region].en}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
