import { NextResponse, type NextRequest } from "next/server";
import { detectMarket, isMarketSlug } from "@/lib/markets";

const MARKET_COOKIE = "ht_market";

/**
 * 1) 根路径按访客来源国自动分流到对应市场站点（已选择过的沿用 cookie）
 * 2) 把当前市场写进请求头，供根 layout 设置 <html lang>
 */
export default function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const first = pathname.split("/")[1] ?? "";

  if (isMarketSlug(first)) {
    const headers = new Headers(req.headers);
    headers.set("x-market", first);
    headers.set("x-pathname", pathname);
    const res = NextResponse.next({ request: { headers } });
    if (req.cookies.get(MARKET_COOKIE)?.value !== first) {
      res.cookies.set(MARKET_COOKIE, first, { path: "/", maxAge: 60 * 60 * 24 * 180 });
    }
    return res;
  }

  if (pathname === "/") {
    const remembered = req.cookies.get(MARKET_COOKIE)?.value;
    const target =
      remembered && isMarketSlug(remembered)
        ? remembered
        : detectMarket(
            req.headers.get("cf-ipcountry") ??
              req.headers.get("x-vercel-ip-country") ??
              req.headers.get("x-country"),
            req.headers.get("accept-language"),
          );
    const url = req.nextUrl.clone();
    url.pathname = `/${target}`;
    url.search = search;
    return NextResponse.redirect(url);
  }

  const headers = new Headers(req.headers);
  headers.set("x-pathname", pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
};
