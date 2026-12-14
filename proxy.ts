import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale } from "@/lib/i18n/config";

/**
 * Locale routing.
 *  - English (default) is served without a prefix: /shop  → rewritten internally to /en/shop
 *  - Arabic is served under /ar:                      /ar/shop
 *  - /en/... redirects to the unprefixed canonical URL.
 *  - A visitor who chose Arabic (cookie) and opens an unprefixed storefront URL is redirected to /ar/...
 *  - The admin area (/adminPalmar) is never prefixed; its language comes from the cookie.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const cookieLocale = request.cookies.get(LOCALE_COOKIE)?.value;
  const preferred = isLocale(cookieLocale) ? cookieLocale : DEFAULT_LOCALE;

  const segment = pathname.split("/")[1];

  if (segment === DEFAULT_LOCALE) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(DEFAULT_LOCALE.length + 1) || "/";
    return NextResponse.redirect(url, 308);
  }

  if (isLocale(segment)) {
    // Explicit non-default locale prefix: serve as-is, but the admin area is never prefixed.
    const rest = pathname.slice(segment.length + 1) || "/";
    if (rest.startsWith("/adminPalmar")) {
      const url = request.nextUrl.clone();
      url.pathname = rest;
      const res = NextResponse.redirect(url);
      res.cookies.set(LOCALE_COOKIE, segment, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
      return res;
    }
    return NextResponse.next();
  }

  const isAdmin = pathname === "/adminPalmar" || pathname.startsWith("/adminPalmar/");
  if (!isAdmin && preferred !== DEFAULT_LOCALE) {
    const url = request.nextUrl.clone();
    url.pathname = `/${preferred}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const url = request.nextUrl.clone();
  url.pathname = `/${isAdmin ? preferred : DEFAULT_LOCALE}${pathname === "/" ? "" : pathname}`;
  url.search = search;
  const res = NextResponse.rewrite(url);
  if (isAdmin) res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico|robots.txt|sitemap.xml|placeholders|.*\\.[\\w]+$).*)"],
};
