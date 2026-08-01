import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { loadStore } from "@/lib/storefront";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ market: string; slug: string }> };

async function loadPage(slug: string, locale: string) {
  return (
    (await prisma.contentBlock.findFirst({ where: { kind: "page", slug, locale } })) ??
    (await prisma.contentBlock.findFirst({ where: { kind: "page", slug, locale: "en" } }))
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { market, slug } = await params;
  const store = await loadStore(market);
  const page = await loadPage(slug, store.market.locale);
  return page ? { title: page.title } : {};
}

/** 极简 Markdown 子集：**加粗** 与段落 */
function renderParagraph(text: string, key: number) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <p key={key} className="text-[15.5px] leading-relaxed text-ink-700">
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i} className="font-semibold text-ink-900">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </p>
  );
}

export default async function ContentPage({ params }: Props) {
  const { market: marketSlug, slug } = await params;
  const store = await loadStore(marketSlug);
  const page = await loadPage(slug, store.market.locale);
  if (!page) notFound();

  return (
    <article className="container-x max-w-2xl py-10 lg:py-16">
      <h1 className="font-display text-[34px] leading-tight tracking-tight">{page.title}</h1>
      <div className="mt-6 space-y-4">
        {page.body.split("\n").filter(Boolean).map(renderParagraph)}
      </div>
    </article>
  );
}
