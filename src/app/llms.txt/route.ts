import { home } from "@/content/home";
import { pressItems } from "@/content/press";
import { vw } from "@/content/vw";
import { nav } from "@/lib/navigation";
import { siteConfig } from "@/lib/metadata";

// Built once at build time from the site's content, so it stays in sync with the pages.
export const dynamic = "force-static";

const url = (path: string) => `${siteConfig.url}${path}`;
const bullets = (items: string[]) => items.map((item) => `- ${item}`).join("\n");

function buildLlmsTxt(): string {
  const { aboutUs, ourHistory, whoWeAre, theSpace, getDirections, questionsAndAnswers } = home;
  const { address } = siteConfig;
  const fullAddress = `${address.street}, ${address.city}, ${address.state} ${address.zip}`;
  const coverage = pressItems.filter((item) => item.href);

  const sections = [
    `# ${siteConfig.name}`,
    `> ${siteConfig.description}`,
    [
      "## Key facts",
      bullets([
        `Type: historic wedding and event venue (weddings, corporate events, celebrations, productions, exhibitions, concerts, private gatherings)`,
        `Address: ${fullAddress}`,
        `Website: ${siteConfig.url}`,
        `Email: ${siteConfig.email}`,
        `Tours: by appointment only. Inquire at ${url("/contact")}`,
      ]),
    ].join("\n\n"),
    ["## About", ...aboutUs.paragraphs].join("\n\n"),
    [`## ${ourHistory.heading}`, ourHistory.body].join("\n\n"),
    [`## ${whoWeAre.heading}`, ...whoWeAre.paragraphs].join("\n\n"),
    [
      `## ${theSpace.heading}`,
      ...theSpace.paragraphs,
      `### ${theSpace.amenities.heading}`,
      bullets(theSpace.amenities.items),
    ].join("\n\n"),
    [
      "## Location and directions",
      getDirections.intro,
      `Directions: ${getDirections.directions}`,
      getDirections.airportNote,
      `### ${getDirections.hotelsHeading}`,
      bullets(getDirections.hotels.map((h) => `${h.name} (${h.distance})`)),
    ].join("\n\n"),
    [
      "## Frequently asked questions",
      ...questionsAndAnswers.faqs.map((faq) => `### ${faq.question}\n\n${faq.answer}`),
    ].join("\n\n"),
    [
      "## Vintage VW bus rental",
      vw.intro,
      `Waitlist: ${url("/vw")}`,
    ].join("\n\n"),
    [
      "## Pages",
      bullets([
        `[Home](${url("")}): about the venue, the space, amenities, team, directions and FAQ`,
        `[Contact and inquiries](${url("/contact")}): book a tour or ask about dates`,
        `[Applause](${url("/applause")}): testimonials from couples and clients`,
        `[Press](${url("/press")}): media coverage`,
        `[Vintage VW bus](${url("/vw")}): waitlist for the blush-pink VW bus rental`,
      ]),
    ].join("\n\n"),
    ...(coverage.length
      ? [
          [
            "## Press coverage",
            bullets(coverage.map((item) => `[${item.outlet}: ${item.title}](${item.href})`)),
          ].join("\n\n"),
        ]
      : []),
    ["## Social", bullets(nav.footer.social.map((s) => `[${s.label}](${s.href})`))].join("\n\n"),
  ];

  return `${sections.join("\n\n")}\n`;
}

export function GET() {
  return new Response(buildLlmsTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
