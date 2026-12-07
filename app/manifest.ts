import type { MetadataRoute } from "next";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/seo";

// Web app manifest - Next's file-convention equivalent of a hand-written
// manifest.json, served automatically at /manifest.webmanifest. Mainly a
// "add to home screen"/PWA signal (controls the name, icon, and theme
// color shown if a visitor saves the site), but Lighthouse's SEO/PWA
// audits also flag a missing manifest, and some crawlers use it as a
// weak site-identity signal - a small, low-effort addition with no
// downside. icon.png is reused rather than adding a new asset (same file
// app/icon.png already serves as the favicon via Next's file convention).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} - ${SITE_TAGLINE}`,
    short_name: SITE_NAME,
    description:
      "Doorstep tailoring and alteration service in Delhi NCR - fabric picked up from your home, stitched by a verified tailor, delivered back to your door.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8f6f1",
    theme_color: "#171717",
    icons: [
      {
        src: "/icon.png",
        sizes: "909x840",
        type: "image/png",
      },
    ],
  };
}
