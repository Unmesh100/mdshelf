import type { MetadataRoute } from "next";
import { books, getChapters } from "@/lib/content";
import { ROOMS } from "@/lib/rooms";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

/** The home page, every book and chapter, and the front door of each room. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/pricing/",
    ...books.flatMap((b) => [`/${b.slug}/`, ...getChapters(b.slug).map((c) => `/${b.slug}/${c.slug}/`)]),
    ...ROOMS.map((r) => `/${r.slug}/`),
  ];
  return paths.map((path) => ({ url: `${SITE.url}${path}` }));
}
