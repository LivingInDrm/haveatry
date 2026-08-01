import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { getMarket } from "@/lib/markets";
import "./globals.css";

const siteName = process.env.NEXT_PUBLIC_SITE_NAME || "Nestora";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: `${siteName} — Home essentials for Southeast Asia`,
    template: `%s | ${siteName}`,
  },
  description:
    "Storage, kitchen, bedding and decor essentials shipped across Singapore, Malaysia, Thailand and Indonesia.",
  applicationName: siteName,
  formatDetection: { telephone: false },
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#faf7f4",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const market = getMarket(h.get("x-market") ?? undefined);
  const isAdmin = (h.get("x-pathname") ?? "").startsWith("/admin");
  const lang = market?.locale ?? (isAdmin ? "zh" : "en");

  return (
    <html lang={lang}>
      <body>{children}</body>
    </html>
  );
}
