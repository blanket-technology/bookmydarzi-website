// Single source of truth for blog post metadata (title, slug, excerpt,
// target keyword, publish date) - used by both the blog index
// (app/blog/page.tsx) and sitemap.ts, so a new post only needs to be added
// here once rather than duplicated across three places.
export type BlogPost = {
  slug: string;
  title: string;
  excerpt: string;
  targetKeyword: string;
  datePublished: string; // ISO date
  readMinutes: number;
};

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "tailor-near-me-doorstep-tailoring-noida-delhi-ncr",
    title: "Looking for a \"Tailor Near Me\"? Why Doorstep Tailoring Beats a Local Shop",
    excerpt:
      "Searching for a tailor near you usually means guessing which local shop is reliable. Here's how doorstep tailoring in Noida and Delhi NCR solves the problems that come with walk-in tailor shops.",
    targetKeyword: "tailor near me",
    datePublished: "2026-01-12",
    readMinutes: 6,
  },
  {
    slug: "online-tailoring-service-how-it-works",
    title: "Online Tailoring Service: How Booking a Tailor Online Actually Works",
    excerpt:
      "An online tailoring service sounds convenient, but how does a tailor take your measurements without seeing you in person? Here's exactly how the pickup-to-delivery process works, step by step.",
    targetKeyword: "online tailoring service",
    datePublished: "2026-01-19",
    readMinutes: 7,
  },
  {
    slug: "fast-tailoring-services-same-day-urgent-stitching",
    title: "Fast Tailoring Services: What \"Same-Day\" and \"Urgent\" Stitching Really Means",
    excerpt:
      "Need a garment altered or stitched in a hurry? Here's what realistically counts as fast tailoring, when same-day delivery is possible, and how to avoid last-minute surprises before an event.",
    targetKeyword: "fast tailoring services",
    datePublished: "2026-01-26",
    readMinutes: 6,
  },
  {
    slug: "clothing-alterations-guide-what-can-be-altered",
    title: "The Complete Guide to Clothing Alterations: What Can (and Can't) Be Fixed",
    excerpt:
      "Too loose, too tight, too long? Most clothing problems are fixable with the right alteration. Here's a practical guide to what every common alteration actually involves and what it costs.",
    targetKeyword: "clothing alterations near me",
    datePublished: "2026-02-02",
    readMinutes: 8,
  },
  {
    slug: "wedding-ethnic-wear-stitching-guide",
    title: "Wedding & Ethnic Wear Stitching: How to Get a Perfect Fit for Your Big Day",
    excerpt:
      "Lehengas, sherwanis and blouses need a different level of precision than everyday clothing. Here's how to plan your wedding tailoring timeline so nothing is rushed the week of the event.",
    targetKeyword: "wedding blouse stitching near me",
    datePublished: "2026-02-09",
    readMinutes: 7,
  },
  {
    slug: "how-to-take-body-measurements-at-home-for-stitching",
    title: "How to Take Your Own Body Measurements at Home for Stitching",
    excerpt:
      "Whether you're booking an online tailor or just curious, here's a simple, accurate way to measure chest, waist, shoulder and length at home with nothing but a measuring tape.",
    targetKeyword: "how to take body measurements for stitching",
    datePublished: "2026-02-16",
    readMinutes: 6,
  },
  {
    slug: "trouser-jeans-alteration-zip-replacement-near-me",
    title: "Trouser & Jeans Alteration: Zip Replacement, Waist and Length Fixes Near You",
    excerpt:
      "A broken zip or an ill-fitting waist doesn't mean a new pair of trousers. Here's what trouser and jeans alteration actually involves, what a zip replacement costs, and how fast it can be done.",
    targetKeyword: "trouser zip replacement near me",
    datePublished: "2026-02-23",
    readMinutes: 5,
  },
];

export function getBlogPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((p) => p.slug === slug);
}
