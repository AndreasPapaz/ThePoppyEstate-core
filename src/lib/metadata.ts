import type { Metadata } from "next";
import { home } from "@/content/home";
import { nav } from "@/lib/navigation";

export const siteConfig = {
  name: "The Poppy Estate",
  description: "Historic elegance, reimagined for your most unforgettable moments. A luxury wedding and event venue at 251 South River Street, Aurora, Illinois.",
  // The live site redirects the bare domain to www, so www is the canonical host.
  url: "https://www.thepoppyestate.com",
  email: "hello@thepoppyestate.com",
  logo: "/poppyicon.png",
  ogImage: {
    url: "/assets/og/the-poppy-estate.jpg",
    width: 1200,
    height: 1540,
    alt: "The Poppy Estate",
  },
  address: {
    street: "251 South River Street",
    city: "Aurora",
    state: "IL",
    zip: "60506",
  },
};

export type OgImage = { url: string; width: number; height: number; alt: string };

export function getMetadata({
  title,
  description,
  path = "",
  ogImage = siteConfig.ogImage,
}: {
  title?: string;
  description?: string;
  path?: string;
  /** The image shown when the page is shared on social media or in messages. */
  ogImage?: OgImage;
}): Metadata {
  const fullTitle = title ? `${title} | ${siteConfig.name}` : siteConfig.name;
  const fullDescription = description || siteConfig.description;
  const url = `${siteConfig.url}${path}`;

  return {
    metadataBase: new URL(siteConfig.url),
    title: fullTitle,
    description: fullDescription,
    openGraph: {
      type: "website",
      url,
      title: fullTitle,
      description: fullDescription,
      images: [ogImage],
      siteName: siteConfig.name,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: fullDescription,
      images: [{ url: ogImage.url, alt: ogImage.alt }],
    },
    alternates: {
      canonical: url,
    },
  };
}

/** Serializes JSON-LD for a <script> tag; escapes "<" so content can never close the tag. */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const absoluteUrl = (path: string) => new URL(path, siteConfig.url).toString();

/** Site-wide structured data: the venue itself and the website. */
export function getSiteJsonLd() {
  const venueId = `${siteConfig.url}/#venue`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["EventVenue", "LocalBusiness"],
        "@id": venueId,
        name: siteConfig.name,
        description: home.aboutUs.paragraphs[0],
        url: siteConfig.url,
        email: siteConfig.email,
        logo: absoluteUrl(siteConfig.logo),
        image: [absoluteUrl(siteConfig.ogImage.url), absoluteUrl(home.theSpace.image.src)],
        address: {
          "@type": "PostalAddress",
          streetAddress: siteConfig.address.street,
          addressLocality: siteConfig.address.city,
          addressRegion: siteConfig.address.state,
          postalCode: siteConfig.address.zip,
          addressCountry: "US",
        },
        hasMap: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(home.getDirections.mapAddress)}`,
        sameAs: nav.footer.social.map((link) => link.href),
        amenityFeature: home.theSpace.amenities.items.map((item) => ({
          "@type": "LocationFeatureSpecification",
          name: item,
          value: true,
        })),
        publicAccess: false,
      },
      {
        "@type": "WebSite",
        "@id": `${siteConfig.url}/#website`,
        name: siteConfig.name,
        url: siteConfig.url,
        publisher: { "@id": venueId },
      },
    ],
  };
}

/** FAQPage structured data built from the home page's Questions & Answers. */
export function getFaqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: home.questionsAndAnswers.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}
