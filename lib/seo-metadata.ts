import type { Metadata } from "next";
import { getSiteSettings, mediaUrl } from "@/lib/cms";
import { absoluteUrl } from "@/lib/structured-data";

type OpenGraphInput = {
  url: string;
  title: string;
  description: string;
  image?: string;
  imageAlt?: string;
  type?: "website" | "article";
};

function shareImage(value?: string) {
  if (!value || /(?:^|\/)placeholders\//i.test(value)) return;
  try {
    const url = new URL(absoluteUrl(mediaUrl(value)));
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch { /* Fall back to the configured homepage image. */ }
}

// The settings bundle is already shared with the layout within this request.
// Set both cards on the page: inheriting the layout's Twitter card loses context.
export async function socialMetadata({
  url,
  title,
  description,
  image,
  imageAlt,
  type = "website",
}: OpenGraphInput): Promise<Pick<Metadata, "openGraph" | "twitter">> {
  const { brand, homepage } = await getSiteSettings();
  const specific = shareImage(image);
  const src = specific ?? shareImage(homepage.hero_image) ?? absoluteUrl("/optimized-home/hero-desktop.webp");
  const alt = specific && imageAlt ? imageAlt : `${brand.name}形象照`;
  const card = { title, description, images: [{ url: src, alt }] };
  return {
    openGraph: { ...card, type, locale: "zh_TW", siteName: brand.name, url: absoluteUrl(url) },
    twitter: { ...card, card: "summary_large_image" },
  };
}

