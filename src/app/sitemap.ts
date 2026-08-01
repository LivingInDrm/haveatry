import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { MARKETS } from "@/lib/markets";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  const [products, categories] = await Promise.all([
    prisma.product.findMany({ where: { active: true }, select: { slug: true, updatedAt: true } }),
    prisma.category.findMany({ where: { active: true }, select: { slug: true } }),
  ]);

  const entries: MetadataRoute.Sitemap = [];

  for (const m of MARKETS) {
    const alternates = Object.fromEntries(
      MARKETS.filter((x) => x.region === m.region).map((x) => [x.hreflang, `${base}/${x.slug}`]),
    );

    entries.push({
      url: `${base}/${m.slug}`,
      changeFrequency: "daily",
      priority: 1,
      alternates: { languages: alternates },
    });

    for (const c of categories) {
      entries.push({
        url: `${base}/${m.slug}/c/${c.slug}`,
        changeFrequency: "daily",
        priority: 0.8,
      });
    }
    for (const p of products) {
      entries.push({
        url: `${base}/${m.slug}/p/${p.slug}`,
        lastModified: p.updatedAt,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
    for (const slug of ["about", "shipping", "returns", "faq"]) {
      entries.push({ url: `${base}/${m.slug}/pages/${slug}`, priority: 0.3 });
    }
  }

  return entries;
}
