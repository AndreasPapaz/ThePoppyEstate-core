import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/metadata";

const pages: { path: string; priority: number }[] = [
  { path: "", priority: 1 },
  { path: "/contact", priority: 0.9 },
  { path: "/applause", priority: 0.8 },
  { path: "/press", priority: 0.7 },
  { path: "/vw", priority: 0.7 },
  { path: "/promo-inquire", priority: 0.6 },
  { path: "/silent-auction", priority: 0.5 },
  { path: "/thepoppypromise", priority: 0.6 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.map(({ path, priority }) => ({
    url: `${siteConfig.url}${path}`,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority,
  }));
}
