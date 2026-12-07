"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import type { CatalogServiceLine } from "@/lib/types/catalog";

export interface FeaturedLine {
  line: CatalogServiceLine;
  categoryId: number;
}

const ROTATE_INTERVAL_MS = 5000;

// Auto-rotates through the featured lines the server picked (see
// pickFeaturedServiceLines in app/page.tsx) so the hero stays alive for a
// visitor sitting on the page, rather than a single static pick for the
// whole session. Client-only because it needs a timer; the actual line data
// still comes from the server-rendered catalog fetch, passed in as a prop -
// this component only owns which of those lines is currently showing.
export default function FeaturedHeroCard({ featured }: { featured: FeaturedLine[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (featured.length <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % featured.length);
    }, ROTATE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [featured.length]);

  const current = featured[index];

  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#c99a3d]/20 blur-2xl" />
      {/* Bug fix: this was a fixed h-[420px]/h-[500px] box against a
          max-w-[520px] width - not square, while the catalog images shown
          here are the same 1:1 squares ImageCropModal.jsx enforces on
          upload. object-cover scaled the square image to fill the taller-
          than-wide box's extra height and cropped the left/right edges.
          aspect-square matches the box to the image's real ratio so
          nothing is cropped, with no gaps for the white info card
          overlaid at the bottom to look broken against (unlike
          ProcessScrollytelling's fixed-height section, nothing else
          depends on this box's exact pixel height). */}
      <div className="relative flex aspect-square w-full items-end overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#d7d0c5] via-[#a79e91] to-[#625d56] p-5 shadow-2xl md:p-7">
        {/* Bug fix: PageSpeed's LCP request-discovery audit flagged one of
            these images as not "immediately discoverable" - all `featured`
            images render simultaneously (stacked via position:absolute +
            opacity, not actually unmounted) so the real LCP element (the
            one at opacity-100, index 0 server-side before hydration) was
            competing in the same markup with up to 2 other full-size,
            same-dimensions images with no loading attribute set to
            disambiguate them for the crawler. Only the current (i === 0
            on first paint) image gets priority/eager loading now; every
            other stacked image is explicitly loading="lazy" - still in
            the DOM for the crossfade to work, but unambiguous about
            which one actually matters for LCP. */}
        {featured.map((f, i) => (
          f.line.image_url && (
            <Image
              key={f.line.id}
              src={f.line.image_url}
              alt={f.line.name}
              fill
              sizes="(min-width: 768px) 520px, 100vw"
              className={`object-cover transition-opacity duration-700 ${
                i === index ? "opacity-100" : "opacity-0"
              }`}
              priority={i === 0}
              loading={i === 0 ? undefined : "lazy"}
              fetchPriority={i === 0 ? "high" : "low"}
            />
          )
        ))}
        <div className="relative flex w-full items-center justify-between gap-3 rounded-2xl bg-white/90 px-4 py-3 backdrop-blur">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Featured</p>
            <h2 className="text-lg font-black leading-tight">{current?.line.name ?? "Premium Stitching"}</h2>
            {current?.line.starting_price != null ? (
              <p className="mt-0.5 text-sm font-bold">
                <span className="mr-1 text-[10px] font-bold uppercase text-gray-400">From</span>
                ₹{current.line.starting_price.toLocaleString("en-IN")}
              </p>
            ) : (
              <p className="mt-0.5 text-sm font-bold">Price on request</p>
            )}
          </div>
          <Link
            href={current ? `/services/${current.categoryId}/${current.line.id}` : "/services"}
            className="group shrink-0 rounded-xl bg-[#171717] px-6 py-3.5 text-sm font-bold text-white shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl"
          >
            Book now
            <ArrowRight className="ml-2 inline transition-transform duration-300 group-hover:translate-x-1" size={16} />
          </Link>
        </div>
      </div>
      {featured.length > 1 && (
        <div className="mt-4 flex justify-center">
          {featured.map((f, i) => (
            <button
              key={f.line.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show ${f.line.name}`}
              aria-current={i === index}
              className="flex h-11 w-11 items-center justify-center"
            >
              <span
                className={`block h-2.5 rounded-full transition-all ${
                  i === index ? "w-7 bg-[#171717]" : "w-2.5 bg-black/25"
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
