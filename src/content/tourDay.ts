/**
 * Tour-day itinerary content: the places we suggest around a venue tour and the
 * time-of-day rules that decide which kind of place goes in each slot.
 *
 * Staff: hours and addresses change. Review every place at least quarterly,
 * update `hours`, and bump `lastVerified`. See README "Tour-day itinerary links".
 */

export type PlaceCategory =
  | "coffee"
  | "bakery"
  | "lunch"
  | "brewery"
  | "drinks"
  | "dinner"
  | "shopping"
  | "casino"
  | "park"
  | "theater"
  | "market";

export type AttractionCategory = Extract<
  PlaceCategory,
  "shopping" | "casino" | "park" | "theater" | "market"
>;

/** 0 = Sunday … 6 = Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Opening hours per weekday as 24-hour "HH:MM" venue-local times.
 * `null` or a missing day means closed. Use "24:00" for places open past midnight.
 */
export type Hours = Partial<
  Record<Weekday, readonly [open: string, close: string] | null>
>;

export type Place = {
  id: string;
  name: string;
  /** In priority order within each category: earlier places are suggested first. */
  categories: PlaceCategory[];
  description: string;
  address: string;
  lat: number;
  lng: number;
  /** Shown to couples, e.g. "4 min walk" or "15 min drive". */
  distanceFromVenue: string;
  website?: string;
  hours: Hours;
  /**
   * For seasonal places: the yearly "MM-DD" range (inclusive) when it is open.
   * Outside it, or for a tour with no date, the place is never suggested.
   */
  season?: { from: string; to: string };
  /** Hours for specific "YYYY-MM-DD" dates that replace `hours` that day; null means closed. */
  dateHours?: Record<string, readonly [open: string, close: string] | null>;
  /** ISO date the hours/address were last checked. */
  lastVerified: string;
  /** Where the hours/address were checked. */
  source: string;
};

export type TimeBand = {
  id: "morning" | "afternoon" | "evening";
  /** Inclusive tour start range, "HH:MM". */
  from: string;
  to: string;
  before: PlaceCategory[];
  after: PlaceCategory[];
  /** Attraction categories in default order for this band. */
  attractions: AttractionCategory[];
};

export const venue = {
  id: "venue",
  name: "The Poppy Estate",
  description:
    "Your private tour of the estate with our event team. Plan on about an hour.",
  address: "251 South River Street, Aurora, IL 60506",
  lat: 41.7547995,
  lng: -88.3226223,
} as const;

const daily = (open: string, close: string): Hours => ({
  0: [open, close],
  1: [open, close],
  2: [open, close],
  3: [open, close],
  4: [open, close],
  5: [open, close],
  6: [open, close],
});

export const places: Place[] = [
  // — Coffee —
  {
    id: "dapper-brews",
    name: "Dapper Brews Coffee",
    categories: ["coffee"],
    description:
      "Independent coffee bar a short walk up River Street, known for horchata lattes and cold brew.",
    address: "140 S River St, Unit 106, Aurora, IL 60506",
    lat: 41.7563826,
    lng: -88.3201822,
    distanceFromVenue: "4 min walk",
    website: "https://www.dapperbrewscoffee.com/",
    hours: {
      0: ["08:00", "15:00"],
      2: ["07:00", "15:00"],
      3: ["07:00", "15:00"],
      4: ["07:00", "15:00"],
      5: ["07:00", "15:00"],
      6: ["08:00", "15:00"],
    },
    lastVerified: "2026-12-09",
    source: "Yelp + City of Aurora Restaurant Week listing",
  },
  {
    id: "tredwell-coffee",
    name: "Tredwell Coffee",
    categories: ["coffee"],
    description: "Downtown favorite with a patio overlooking the Fox River.",
    address: "14 W Downer Pl, Suite 18, Aurora, IL 60506",
    lat: 41.757672,
    lng: -88.3174913,
    distanceFromVenue: "9 min walk",
    website: "https://www.tredwellcoffee.com/",
    // Listings conflict (some say 7–7 weekdays); these are the most conservative.
    hours: {
      0: ["08:00", "13:00"],
      1: ["07:00", "15:00"],
      2: ["07:00", "15:00"],
      3: ["07:00", "15:00"],
      4: ["07:00", "15:00"],
      5: ["07:00", "15:00"],
      6: ["07:00", "15:00"],
    },
    lastVerified: "2026-12-09",
    source:
      "tredwellcoffee.com (older page) + Yellow Pages; conflicting — call (630) 844-1418",
  },

  // — Bakery —
  {
    id: "la-france-bakery",
    name: "La France Bakery",
    categories: ["bakery"],
    description:
      "Family bakery with café seating: pan dulce, cakes and pastries for a sweet pre-tour snack.",
    address: "118 E Galena Blvd, Aurora, IL 60505",
    lat: 41.7570261,
    lng: -88.312708,
    distanceFromVenue: "14 min walk",
    hours: daily("06:00", "21:00"),
    lastVerified: "2026-12-09",
    source: "Yelp + Roadtrippers",
  },

  // — Lunch / brewery / drinks / dinner —
  {
    id: "foreign-exchange-brewing",
    name: "Foreign Exchange Brewing Co.",
    categories: ["brewery", "drinks"],
    description:
      "Downtown taproom just around the corner from the estate, with house-brewed beer and a kitchen for a quick snack.",
    address: "110 Cross St, Suite 100, Aurora, IL 60506",
    lat: 41.755718,
    lng: -88.32216,
    distanceFromVenue: "2 min walk",
    website: "https://www.foreignexchangebrewing.com/",
    hours: {
      0: ["12:00", "19:00"],
      1: ["15:00", "21:00"],
      2: ["15:00", "21:00"],
      3: ["15:00", "21:00"],
      4: ["12:00", "21:00"],
      5: ["12:00", "23:00"],
      6: ["12:00", "23:00"],
    },
    lastVerified: "2026-12-09",
    source: "foreignexchangebrewing.com + Apple Maps",
  },
  {
    id: "mccarty-mills",
    name: "McCarty Mills Taproom",
    categories: ["brewery"],
    description:
      "Neighborhood craft-beer taproom just up River Street, with a full-time kitchen.",
    address: "140 S River St, Unit 108, Aurora, IL 60506",
    lat: 41.7563826,
    lng: -88.3201822,
    distanceFromVenue: "4 min walk",
    website: "https://www.mccartymills.com/",
    hours: {
      0: ["12:00", "20:00"],
      3: ["16:00", "22:00"],
      4: ["12:00", "22:00"],
      5: ["12:00", "22:00"],
      6: ["12:00", "22:00"],
    },
    lastVerified: "2026-12-09",
    source: "mccartymills.com + Yelp (Jan 2026)",
  },
  {
    id: "saddle-up-at-q",
    name: "Saddle Up at Q Saloon and Eatery",
    // Dinner only: first choice for post-tour dinner when open. 21+.
    categories: ["dinner"],
    description:
      "Southern-style saloon with burgers, comfort food, live country bands and line dancing. Guests must be 21+.",
    address: "4440 Ogden Ave, Aurora, IL 60504",
    lat: 41.7532497,
    lng: -88.2084586,
    distanceFromVenue: "15 min drive",
    website: "https://saddleupatq.com/",
    // Closes 1:00 Wed–Thu and 2:00 Fri–Sat; "24:00" stands in for past midnight.
    hours: {
      3: ["17:00", "24:00"],
      4: ["17:00", "24:00"],
      5: ["17:00", "24:00"],
      6: ["17:00", "24:00"],
    },
    lastVerified: "2026-12-14",
    source: "saddleupatq.com (hours/location block)",
  },
  {
    id: "arthouse",
    name: "Arthouse",
    categories: ["lunch", "dinner"],
    description:
      "Burgers, shakes and American fare in the Aurora Arts Center, next to the Paramount Theatre.",
    address: "5 E Galena Blvd, Aurora, IL 60506",
    lat: 41.7579654,
    lng: -88.3148344,
    distanceFromVenue: "12 min walk",
    hours: {
      0: ["11:00", "22:00"],
      2: ["16:00", "22:00"],
      3: ["11:00", "22:00"],
      4: ["11:00", "22:00"],
      5: ["11:00", "23:00"],
      6: ["11:00", "23:00"],
    },
    lastVerified: "2026-12-09",
    source: "Yelp (Oct 2026) + Zmenu",
  },
  {
    id: "two-brothers-roundhouse",
    name: "Two Brothers Roundhouse",
    categories: ["brewery", "lunch", "drinks", "dinner"],
    description:
      "Brewpub in Aurora's restored 1856 railroad roundhouse, across from the Fox River.",
    address: "205 N Broadway, Aurora, IL 60505",
    lat: 41.7608696,
    lng: -88.3090127,
    distanceFromVenue: "5 min drive",
    website: "https://www.twobrothersbrewing.com/restaurants",
    hours: {
      0: ["11:00", "22:00"],
      2: ["11:00", "22:00"],
      3: ["11:00", "22:00"],
      4: ["11:00", "22:00"],
      5: ["11:00", "24:00"],
      6: ["11:00", "24:00"],
    },
    lastVerified: "2026-12-09",
    source: "Yelp (Nov 2026)",
  },
  {
    id: "la-quinta-de-los-reyes",
    name: "La Quinta de los Reyes",
    categories: ["lunch", "dinner"],
    description: "Upscale Mexican dining in the heart of downtown.",
    address: "36 E New York St, Aurora, IL 60505",
    lat: 41.7585025,
    lng: -88.3124533,
    distanceFromVenue: "15 min walk",
    website: "https://laquintaaurora.com/",
    hours: {
      0: ["11:00", "22:00"],
      1: ["11:00", "22:00"],
      2: ["11:00", "22:00"],
      3: ["11:00", "22:00"],
      4: ["11:00", "22:00"],
      5: ["11:00", "24:00"],
      6: ["11:00", "24:00"],
    },
    lastVerified: "2026-12-09",
    source: "laquintaaurora.com",
  },
  {
    id: "ballydoyle",
    name: "Ballydoyle Irish Pub",
    categories: ["drinks", "lunch", "dinner"],
    description:
      "Classic Irish pub on Restaurant Row with comfort food and live music.",
    address: "28 W New York St, Aurora, IL 60506",
    lat: 41.75945,
    lng: -88.3151457,
    distanceFromVenue: "13 min walk",
    website: "https://ballydoylepub.com/",
    hours: {
      0: ["11:00", "22:00"],
      1: ["15:00", "22:00"],
      2: ["15:00", "22:00"],
      3: ["11:00", "22:00"],
      4: ["11:00", "22:00"],
      5: ["11:00", "24:00"],
      6: ["11:00", "24:00"],
    },
    lastVerified: "2026-12-09",
    source: "Apple Maps + Chicago Bound 2026 guide",
  },
  {
    id: "tavern-on-broadway",
    name: "Tavern on Broadway",
    categories: ["drinks", "dinner"],
    description:
      "Cozy wine bar and tavern with craft cocktails and small plates.",
    address: "24 N Broadway, Aurora, IL 60505",
    lat: 41.757878,
    lng: -88.3125261,
    distanceFromVenue: "15 min walk",
    hours: {
      2: ["16:00", "23:00"],
      3: ["16:00", "23:00"],
      4: ["16:00", "23:00"],
      5: ["16:00", "23:00"],
      6: ["16:00", "23:00"],
    },
    lastVerified: "2026-12-09",
    source: "Yelp (Nov 2026) + Tripadvisor",
  },

  // — Attractions —
  {
    id: "christkindlmarket-aurora",
    name: "Christkindlmarket Aurora",
    categories: ["market"],
    description:
      "A German-style Christmas market by the Fox River: roasted nuts, fresh pretzels, bratwurst, hot spiced wine, festive music and vendors from around the world. Admission is free.",
    address: "RiverEdge Park, 360 N Broadway, Aurora, IL 60505",
    lat: 41.7666,
    lng: -88.3127,
    distanceFromVenue: "5 min drive",
    website: "https://www.enjoyaurora.com/christkindlmarket/",
    // Regular season: Thursday–Sunday only.
    hours: {
      0: ["11:00", "18:00"],
      4: ["11:00", "19:00"],
      5: ["11:00", "21:00"],
      6: ["11:00", "21:00"],
    },
    season: { from: "11-20", to: "12-24" },
    // 2026 special hours. Update these each season.
    dateHours: {
      "2026-11-25": ["11:00", "19:00"],
      "2026-11-26": ["11:00", "16:00"],
      "2026-12-21": ["11:00", "19:00"],
      "2026-12-22": ["11:00", "19:00"],
      "2026-12-23": ["11:00", "19:00"],
      "2026-12-24": ["11:00", "16:00"],
    },
    lastVerified: "2026-12-19",
    source: "enjoyaurora.com/christkindlmarket (2026 season)",
  },
  {
    id: "phillips-park-zoo",
    name: "Phillips Park & Zoo",
    categories: ["park"],
    description:
      "Free zoo, gardens and lakeside trails in one of Aurora's oldest parks.",
    address: "1000 Ray Moses Dr, Aurora, IL 60505",
    lat: 41.7362585,
    lng: -88.2941784,
    distanceFromVenue: "7 min drive",
    website:
      "https://www.aurora.il.us/Recreation-and-Amenities/Parks/Phillips-Park/Zoo",
    // Winter hours (Oct–May); summer closes at 17:00. Closed Wednesdays.
    hours: {
      0: ["09:00", "16:00"],
      1: ["09:00", "16:00"],
      2: ["09:00", "16:00"],
      4: ["09:00", "16:00"],
      5: ["09:00", "16:00"],
      6: ["09:00", "16:00"],
    },
    lastVerified: "2026-12-09",
    source: "aurora.il.us (City of Aurora zoo page)",
  },
  {
    id: "chicago-premium-outlets",
    name: "Chicago Premium Outlets",
    categories: ["shopping"],
    description:
      "Open-air outlet center with 150+ designer and name-brand stores.",
    address: "1650 Premium Outlet Blvd, Aurora, IL 60502",
    lat: 41.8000665,
    lng: -88.2761621,
    distanceFromVenue: "15 min drive",
    website: "https://www.premiumoutlets.com/outlet/chicago",
    hours: {
      0: ["11:00", "18:00"],
      1: ["10:00", "20:00"],
      2: ["10:00", "20:00"],
      3: ["10:00", "20:00"],
      4: ["10:00", "20:00"],
      5: ["10:00", "20:00"],
      6: ["10:00", "20:00"],
    },
    lastVerified: "2026-12-09",
    source: "premiumoutlets.com/outlet/chicago/hours",
  },
  {
    id: "hollywood-casino-aurora",
    name: "Hollywood Casino Aurora",
    categories: ["casino"],
    description:
      "The brand-new $360M casino and hotel off I-88, with table games, a sportsbook and restaurants. Guests must be 21+.",
    address: "2500 N Farnsworth Ave, Aurora, IL 60502",
    lat: 41.8055469,
    lng: -88.2840436,
    distanceFromVenue: "15 min drive",
    website: "https://www.pennentertainment.com/hollywood-aurora/",
    hours: daily("00:00", "24:00"),
    lastVerified: "2026-12-09",
    source:
      "PENN Entertainment / Enjoy Aurora (opened June 24, 2026; casino floor 24/7)",
  },
];

/** Time-of-day rules. A tour start falls in exactly one band (09:00–19:00). */
export const bands: TimeBand[] = [
  {
    id: "morning",
    from: "09:00",
    to: "11:59",
    before: ["coffee"],
    after: ["lunch", "brewery"],
    attractions: ["market", "park", "shopping", "casino"],
  },
  {
    id: "afternoon",
    from: "12:00",
    to: "15:59",
    before: ["coffee", "bakery"],
    after: ["brewery"],
    attractions: ["market", "shopping", "park", "casino"],
  },
  {
    id: "evening",
    from: "16:00",
    to: "19:00",
    before: ["drinks"],
    after: ["dinner"],
    attractions: ["market", "casino", "shopping", "park"],
  },
];

export const attractionLabels: Record<AttractionCategory, string> = {
  shopping: "Shopping",
  casino: "Casino",
  park: "Park",
  theater: "Theater",
  market: "Holiday market",
};

export const stopLabels = {
  before: { coffee: "Coffee", bakery: "Sweet treat", drinks: "Pre-tour drink" },
  after: { lunch: "Lunch", brewery: "Beer", dinner: "Dinner" },
} as const;

export const fallbackStop = {
  name: "Explore downtown Aurora",
  description:
    "Our suggested spots are closed at this time. Stroll the Fox River Riverwalk and the historic downtown district, just steps from the estate.",
} as const;

export const tourDayCopy = {
  eyebrow: "Your Tour Day",
  /** Page heading: congratulates the couple by name, or the generic title without one. */
  heading: (names: string | null) =>
    names ? `Congratulations ${names}!` : "Make a Day of It in Aurora",
  intro:
    "We can't wait to show you around The Poppy Estate. Here's a little itinerary we put together so you can enjoy the best of downtown Aurora before and after your tour.",
  exampleNotice:
    "This is an example itinerary for an 11:00 AM tour. Your personalized link from our team will show the plan for your own tour time.",
  /** e.g. "Tour at 2:30 PM" */
  tourTime: (time: string) => `Tour at ${time}`,
  /** Label for the closing-attraction picker; follows the time of that stop. */
  attractionLabel: (partOfDay: "morning" | "afternoon" | "evening") =>
    `Pick your ${partOfDay}`,
  mapLabel: "Map of your tour-day stops",
  footnote:
    "These are local favorites, not sponsored listings. Hours change, so please check with each business before you go.",
} as const;
