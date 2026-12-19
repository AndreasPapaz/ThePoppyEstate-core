/** Copy and photos for The Poppy Promise page (/thepoppypromise). */
export const poppyPromise = {
  eyebrow: "The Poppy Estate",
  title: "The Poppy Promise",
  subtitle: "A Wedding Gifting Initiative",
  intro: "Because love deserves to be celebrated, even through life’s most difficult chapters.",
  photos: [
    { src: "/assets/promise/dog-of-honor.webp", alt: "A black shepherd dog in a lace bandana beside the couple and the bride’s bouquet", width: 1200, height: 1800 },
    { src: "/assets/promise/couple.webp", alt: "A bride and groom touching noses and smiling on the estate’s stone steps", width: 1200, height: 1800 },
    { src: "/assets/promise/ceremony-music.webp", alt: "A guest in a white shirt singing and playing acoustic guitar at an outdoor ceremony", width: 1800, height: 1200 },
  ],
  gift: {
    heading: "A Gift From Our Family to Yours",
    items: ["Complimentary venue rental up to $10,000", "$5,000 in catering assistance", "Beverage package provided at cost"],
  },
  form: {
    heading: "Share Your Story",
    storyLabel: "Your story",
    storyHint: "Tell us about the two of you and the chapter you’re in right now.",
    submit: "Share Our Story",
    success: "Thank you for sharing your story with us. Our team reads every one, and we’ll be in touch.",
  },
} as const;
