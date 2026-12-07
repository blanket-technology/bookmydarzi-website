import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { BLOG_POSTS } from "@/lib/blogPosts";

export const metadata: Metadata = {
  title: "Tailoring Tips & Guides",
  description:
    "Guides on doorstep tailoring, online stitching, alterations and fabric care from BookMyDarzi - Delhi NCR's doorstep tailoring platform.",
  alternates: { canonical: "/blog" },
  openGraph: { title: "Tailoring Tips & Guides | BookMyDarzi", url: "/blog" },
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" });
}

export default function BlogIndexPage() {
  const posts = [...BLOG_POSTS].sort((a, b) => b.datePublished.localeCompare(a.datePublished));

  return (
    <main className="bg-cream">
      <div className="mx-auto max-w-5xl px-5 py-16 lg:px-8 lg:py-20">
        <p className="text-xs font-black uppercase tracking-[.2em] text-gold-deep">The BookMyDarzi Blog</p>
        <h1 className="mt-2 max-w-2xl text-4xl font-black leading-[1.1] tracking-[-.03em] md:text-5xl">
          Tailoring tips, guides &amp; everything in between
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-gray-600">
          Practical, no-nonsense guides on doorstep tailoring, alterations and getting the perfect fit -
          written for anyone in Delhi NCR searching for a tailor who actually shows up.
        </p>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {posts.map((post) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className="group flex flex-col rounded-2xl border border-black/5 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
            >
              <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-400">
                <Clock size={13} />
                {formatDate(post.datePublished)} · {post.readMinutes} min read
              </p>
              <h2 className="mt-3 text-xl font-black leading-tight tracking-[-.01em] group-hover:text-gold-deep">
                {post.title}
              </h2>
              <p className="mt-3 flex-1 text-sm leading-6 text-gray-600">{post.excerpt}</p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-ink">
                Read more{" "}
                <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
