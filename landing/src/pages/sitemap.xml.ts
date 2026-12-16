import type { APIRoute } from "astro";
import { SITE } from "../lib/site";

// One row per page. `updated` is the day the page's content last changed, set by hand:
// a date that moves on every deploy teaches crawlers to ignore it.
const PAGES = [{ path: "/", updated: "2026-12-16" }];

export const GET: APIRoute = () => {
  const urls = PAGES.map(
    (p) => `  <url><loc>${new URL(p.path, SITE).href}</loc><lastmod>${p.updated}</lastmod></url>`,
  ).join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
};
