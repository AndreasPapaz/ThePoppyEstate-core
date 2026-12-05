import type { Metadata } from "next";

export const siteConfig = {
  name: "The Poppy Estate",
  description: "Historic elegance, reimagined for your most unforgettable moments. A luxury wedding and event venue at 251 South River Street, Aurora, Illinois.",
  url: "https://thepoppyestate.com",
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

export function getLocalBusinessJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "EventVenue"],
    name: siteConfig.name,
    address: {
      "@type": "PostalAddress",
      streetAddress: siteConfig.address.street,
      addressLocality: siteConfig.address.city,
      addressRegion: siteConfig.address.state,
      postalCode: siteConfig.address.zip,
      addressCountry: "US",
    },
  };
}
