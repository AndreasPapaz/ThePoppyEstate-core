/**
 * The Poppy Estate rate card. Weddings: the Venue Pricing info packet (pages 9–10).
 * Non-wedding events: the non-wedding venue rental rate sheet. Bar minimums are as
 * set by the venue team.
 *
 * To change a price: edit the numbers here, then run `npm test`. The tests in
 * pricing.test.ts pin these numbers, so update them too; a failing test is the
 * reminder that a price really changed.
 *
 * All amounts are whole US dollars.
 */

/** Weddings and non-wedding events have separate rate cards. */
export const eventTypes = ["Wedding", "Non-wedding"] as const;
export type EventType = (typeof eventTypes)[number];

/** Event types offered before the split; old inquiry links carrying one are read as "Non-wedding". */
export const LEGACY_EVENT_TYPES: readonly string[] = ["Shower", "Corporate", "Celebration", "Other"];

export const isWedding = (eventType: EventType) => eventType === "Wedding";

export type Season = "off" | "busy";
/** Weekday = Monday–Thursday. */
export type DayKind = "weekday" | "friday" | "saturday" | "sunday";

export const seasons: Record<Season, { label: string; months: readonly number[] }> = {
  off: { label: "Off season", months: [12, 1, 2, 3] },
  busy: { label: "Busy season", months: [4, 5, 6, 7, 8, 9, 10, 11] },
};

export const dayKindLabels: Record<DayKind, string> = {
  weekday: "Weekday",
  friday: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",
};

/** Weddings: 12-hour venue rental + 6-hour event time. Holiday weekends (Fri–Sun) use the Saturday rate plus HOLIDAY_FEE. */
export const venueRentalRates: Record<Season, Record<DayKind, number>> = {
  off: { weekday: 5750, friday: 6500, saturday: 7250, sunday: 6000 },
  busy: { weekday: 6000, friday: 7000, saturday: 8250, sunday: 6750 },
};

/** Flat fee added to every holiday weekend (Fri–Sun) or weekday-holiday wedding date, on top of the Saturday rate. Weddings only. */
export const HOLIDAY_FEE = 2500;

/**
 * Non-wedding events: 3-hour venue rental + 30 minutes for setup and cleanup,
 * the same in every season. Holiday weekends (Fri–Sun) use the Saturday rate, with no holiday fee.
 */
export const nonWeddingRentalRates: Record<DayKind, number> = { weekday: 2500, sunday: 2500, friday: 3500, saturday: 3500 };

/** Non-wedding events only: each hour beyond the 3-hour rental. */
export const EXTRA_HOUR_RATE = 275;
export const MAX_EXTRA_HOURS = 6;

/** Weddings only. */
export const venueAddOns = [
  {
    id: "ceremony",
    label: "Ceremony + Rehearsal",
    description: "Hold your ceremony on site, with a one-hour rehearsal beforehand. Available any day.",
    price: 1500,
  },
  {
    id: "earlyAccess",
    label: "Early Access",
    description: "Start your day at 8:00 AM instead of 12 PM.",
    price: 1000,
  },
] as const;
export type VenueAddOnId = (typeof venueAddOns)[number]["id"];

export const barPackages = [
  {
    id: "non-alcoholic",
    label: "Non-alcoholic / BYOB",
    description: "Bar staff serving non-alcoholic drinks, or alcohol you bring.",
    perGuest: 15,
    alcoholic: false,
  },
  { id: "beer-wine", label: "Beer + Wine", description: "Beer and wine, served by our bar staff.", perGuest: 29, alcoholic: true },
  {
    id: "beer-wine-liquor",
    label: "Beer, Wine + Liquor",
    description: "A full bar, served by our bar staff.",
    perGuest: 39,
    alcoholic: true,
  },
] as const;
export type BarPackageId = (typeof barPackages)[number]["id"];

/** Staff quotes only: a flat fee when the couple brings an outside caterer. Any event type; not taxed or discounted. */
export const OUTSIDE_CATERING_FEE = 1000;

/**
 * Bar add-ons only staff can quote (the admin quote builder). All are alcohol,
 * so they're taxed, and they count toward the bar minimum.
 */
export const staffBarAddOns = {
  /** Beer, Wine + Liquor only. */
  specialtyCocktail: { label: "Specialty cocktail", perGuest: 5 },
  /** Beer, Wine + Liquor only. */
  customCocktail: { label: "Custom cocktail", perGuest: 15 },
  /** Beer, Wine + Liquor only; per guest, per premium liquor. */
  premiumLiquor: { label: "Premium liquor", perGuestPerLiquor: 5, maxLiquors: 10 },
  /** Per guest: the lower price with an alcohol package, the higher with Non-alcoholic / BYOB. */
  dinnerWine: { label: "Dinner wine", perGuest: { withAlcohol: 14, byob: 16 } },
  champagneToast: { label: "Champagne toast", perGuest: { withAlcohol: 16, byob: 18 } },
  /** Weddings only: a custom signature beer from a local craft brewery, by the beer. */
  customBeer: { label: "Your own beer", perBeer: 15, minimum: 24, maximum: 5000 },
} as const;

/** Every bar package is raised to at least this amount, by event type. */
export const barMinimums: Record<EventType, number> = { Wedding: 3500, "Non-wedding": 1500 };

/** Alcohol tax, as a whole-number percentage of alcohol charges. */
export const ALCOHOL_TAX_PERCENT = 10;

/** A saved quote is valid for this many days from the day it was issued. */
export const QUOTE_VALID_DAYS = 7;

/** A staff-built quote is valid this many days from issue unless staff pick a valid-through date. */
export const STAFF_QUOTE_VALID_DAYS = 15;

/**
 * After an inquiry, the visitor's browser remembers their quote estimator for
 * this many days, so they can come back to it without inquiring again.
 */
export const QUOTE_ACCESS_DAYS = 15;

/** Largest guest count a quote accepts (the inquiry form's limit). */
export const MAX_GUESTS = 1000;

/** The holiday weekend sentence at the end of the "venue rental includes" copy. */
const HOLIDAY_SENTENCE = / All holiday weekend dates \(Friday - Sunday\)[^.]*\./;

/**
 * The "venue rental includes" copy for the quote page (or PDF). With `holidayFee`
 * false (staff waived it) the holiday weekend sentence is left out entirely.
 */
export function rentalIncludesCopy(eventType: EventType, { pdf = false, holidayFee = true }: { pdf?: boolean; holidayFee?: boolean } = {}): string {
  const text = (pdf ? quoteCopy.rentalIncludesPdf : quoteCopy.rentalIncludes)[eventType];
  return holidayFee ? text : text.replace(HOLIDAY_SENTENCE, "");
}

export const quoteCopy = {
  heading: "Create a quote & make it yours",
  intro:
    "Mix, match, and customize with our instant quote tool. Explore different options, and submit as many quotes as you’d like. Ready to picture your perfect day? Book a tour today.",
  rentalIncludes: {
    Wedding:
      "An exclusive, 12-hour venue rental + a 6-hour event time (12 PM - 12 AM, reception 6 PM - 12 AM). All holiday weekend dates (Friday - Sunday), and holidays that fall on a weekday, incur Saturday venue rental rates plus a $2,500 holiday fee.",
    "Non-wedding":
      "An exclusive, 3-hour venue rental with 30 minutes for setup + cleanup. All holiday weekend dates (Friday - Sunday), and holidays that fall on a weekday, incur Saturday venue rental rates.",
  } satisfies Record<EventType, string>,
  rentalIncludesPdf: {
    Wedding:
      "The Poppy Estate provides you with an exclusive, 12-hour venue rental + a 6-hour event time (12 PM - 12 AM, reception 6 PM - 12 AM), allowing access to reception tables + chairs, bridal + groom suites, + outdoor patio space. Every event includes an Event Manager. All holiday weekend dates (Friday - Sunday), and holidays that fall on a weekday, incur Saturday venue rental rates plus a $2,500 holiday fee.",
    "Non-wedding":
      "The Poppy Estate provides you with an exclusive, 3-hour venue rental with 30 minutes for setup + cleanup. Every event includes an Event Manager. All holiday weekend dates (Friday - Sunday), and holidays that fall on a weekday, incur Saturday venue rental rates.",
  } satisfies Record<EventType, string>,
  terms: "This quote is an estimate only. Pricing is subject to date availability and a signed contract.",
};

/** What every rental includes, from the info packet ("What's included at The Poppy Estate?"). */
export const includedAmenities: { heading: string; items: string[] }[] = [
  {
    heading: "With the venue",
    items: [
      "Exclusive access to over 30,000 sq. ft. of event space across three levels",
      "Private access to our custom bride’s suite + our custom groom's suite",
      "Day-of Event Manager",
      "Handicap-accessible elevator + guest staircase",
      "1-hour rehearsal if your ceremony is on site",
      "1-hour walk-through a month before your big day",
      "Complimentary coat check",
      "Restrooms on each floor",
      "Free parking and wifi",
    ],
  },
  {
    heading: "During your ceremony",
    items: ["Ceremony chairs for your guest count", "First-floor lounge furniture", "Cards + gifts table on the first floor"],
  },
  {
    heading: "During your cocktail hour",
    items: ["Dedicated bar and bar staff (with a bar package)", "Cocktail tables"],
  },
  {
    heading: "During your reception",
    items: [
      "Exclusive access to the second floor",
      "Four 8.5-foot and three 10-foot marble-top tables",
      "Reception tables for dancing hours",
      "Dessert table and DJ table on the first floor",
    ],
  },
];

/** "What makes The Poppy special" list shown under the included amenities. */
export const poppySpecial: { heading: string; items: string[] } = {
  heading: "What makes The Poppy special",
  items: [
    "A 1970s vintage shuttle bus to wow your guests",
    "A full planning team managing all the details during your entire planning stage",
    "A fully customizable event experience designed around your unique vision, style, and budget",
    "Ability to extend your stay to extend the celebration",
    "Vintage games for a little nostalgic fun",
  ],
};

export const planningTeamHighlight = {
  heading: "Your built-in planning + coordination team",
  body: "Included in every wedding rental. We help with timelines, floor plans and vendors in the months ahead, then run your rehearsal, coordinate vendors and your wedding party, and manage the day, often for 12+ hours, so you can simply celebrate.",
};
