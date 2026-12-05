import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/metadata";

/**
 * AI assistant and search crawlers, named so it's explicit that they're welcome
 * (the "*" rule already allows them; some operators only honour a rule naming them).
 */
const AI_CRAWLERS = [
  // OpenAI / ChatGPT
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  // Anthropic / Claude
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  // Google / Gemini
  "Googlebot",
  "Google-Extended",
  // Meta / Facebook AI
  "meta-externalagent",
  "meta-externalfetcher",
  "FacebookBot",
  // Microsoft / Copilot, Perplexity, Apple
  "Bingbot",
  "PerplexityBot",
  "Perplexity-User",
  "Applebot",
  "Applebot-Extended",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/" },
      { userAgent: AI_CRAWLERS, allow: "/" },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
