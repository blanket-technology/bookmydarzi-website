import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock } from "lucide-react";
import { BLOG_POSTS, getBlogPost } from "@/lib/blogPosts";
import { BLOG_CONTENT } from "@/lib/blogContent";
import { articleJsonLd, jsonLdScript } from "@/lib/seo";

export function generateStaticParams() {
  return BLOG_POSTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { title: post.title, description: post.excerpt, url: `/blog/${post.slug}`, type: "article" },
  };
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" });
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getBlogPost(slug);
  const content = BLOG_CONTENT[slug];
  if (!post || !content) notFound();

  const related = BLOG_POSTS.filter((p) => p.slug !== slug).slice(0, 2);

  return (
    <main className="bg-cream">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(
            articleJsonLd({
              title: post.title,
              description: post.excerpt,
              path: `/blog/${post.slug}`,
              datePublished: post.datePublished,
            }),
          ),
        }}
      />

      <article className="mx-auto max-w-3xl px-5 py-16 lg:px-8 lg:py-20">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-gold-deep hover:text-ink"
        >
          <ArrowLeft size={14} /> Back to blog
        </Link>

        <p className="mt-6 flex items-center gap-1.5 text-xs font-semibold text-gray-400">
          <Clock size={13} />
          {formatDate(post.datePublished)} · {post.readMinutes} min read
        </p>
        <h1 className="mt-2 text-3xl font-black leading-[1.1] tracking-[-.03em] md:text-4xl">
          {post.title}
        </h1>

        <div className="mt-8 space-y-6 text-base leading-7 text-gray-700">{content.intro}</div>

        {content.sections.map((section, i) => (
          <section key={i} className="mt-10">
            <h2 className="text-xl font-black tracking-[-.01em] md:text-2xl">{section.heading}</h2>
            <div className="mt-3 space-y-4 text-base leading-7 text-gray-700">{section.body}</div>
          </section>
        ))}

        {content.cta && (
          <div className="mt-12 rounded-2xl border border-gold/20 bg-white p-6 text-base leading-7 text-gray-700 shadow-sm">
            {content.cta}
          </div>
        )}

        {related.length > 0 && (
          <div className="mt-16 border-t border-black/5 pt-10">
            <p className="text-xs font-black uppercase tracking-[.2em] text-gold-deep">Read next</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {related.map((r) => (
                <Link
                  key={r.slug}
                  href={`/blog/${r.slug}`}
                  className="group rounded-2xl border border-black/5 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <h3 className="text-sm font-black leading-snug group-hover:text-gold-deep">{r.title}</h3>
                </Link>
              ))}
            </div>
          </div>
        )}
      </article>
    </main>
  );
}
