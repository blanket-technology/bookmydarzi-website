import type { MetadataRoute } from "next";
import { getCatalogTree } from "@/lib/services/catalog";
import { groupAlterationTiers } from "@/lib/services/alterationGroups";
import { SITE_URL } from "@/lib/seo";
import { BLOG_POSTS } from "@/lib/blogPosts";

// Static, low-value-churn pages. Auth-gated/transactional pages (login,
// signup, checkout, cart, orders, profile, notifications) are deliberately
// excluded - nothing for a search engine to rank there, and indexing a
// checkout/cart URL just wastes crawl budget.
const STATIC_ROUTES: { path: string; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]; priority: number }[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/services", changeFrequency: "daily", priority: 0.9 },
  { path: "/blog", changeFrequency: "weekly", priority: 0.7 },
  { path: "/about", changeFrequency: "monthly", priority: 0.5 },
  { path: "/faq", changeFrequency: "monthly", priority: 0.5 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.5 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.2 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.2 },
  { path: "/delete-account", changeFrequency: "yearly", priority: 0.2 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

  // Best-effort: the catalog tree is a live backend call, and a transient
  // failure here must not break the whole sitemap (and therefore crawling
  // of the static pages above) - fall back to just the static routes.
  try {
    const { categories } = await getCatalogTree();
    for (const category of categories) {
      for (const line of category.service_lines) {
        entries.push({
          url: `${SITE_URL}/services/${category.id}/${line.id}`,
          changeFrequency: "weekly",
          priority: 0.8,
        });

        // Custom Alterations lines with more than one group render
        // dedicated Repair/Resize/Restyle pages instead of tier cards
        // directly (see app/services/[categoryId]/[lineId]/[slug]/page.tsx) -
        // those need their own sitemap entries too, since they're real,
        // separately-indexable pages now, not just an in-page section.
        if (category.name === "Custom Alterations") {
          const groups = groupAlterationTiers(line.stitching_types);
          if (groups.length > 1) {
            for (const group of groups) {
              entries.push({
                url: `${SITE_URL}/services/${category.id}/${line.id}/${group.key}`,
                changeFrequency: "weekly",
                priority: 0.75,
              });
            }
          }
        }

        for (const tier of line.stitching_types) {
          if (!tier.is_active) continue;
          entries.push({
            url: `${SITE_URL}/services/${category.id}/${line.id}/${tier.service_id}`,
            changeFrequency: "weekly",
            priority: 0.7,
          });
        }
      }
    }
  } catch {
    // Static routes above still get returned.
  }

  for (const post of BLOG_POSTS) {
    entries.push({
      url: `${SITE_URL}/blog/${post.slug}`,
      lastModified: post.datePublished,
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }

  return entries;
}
