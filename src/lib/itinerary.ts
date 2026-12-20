/**
 * Tour-day itinerary: pure scheduling logic. Turns link parameters into a timed
 * list of stops around a venue tour. No React, no browser APIs, no Date "now" —
 * everything is venue-local wall time, so server and client build identical
 * itineraries.
 */
import { z } from "zod";
import {
  attractionLabels,
  bands as defaultBands,
  fallbackStop,
  places as defaultPlaces,
  stopLabels,
  venue,
  type AttractionCategory,
  type Place,
  type PlaceCategory,
  type TimeBand,
  type Weekday,
} from "@/content/tourDay";

// ─── Time helpers ────────────────────────────────────────────────────────────

/** Minutes relative to tour start. */
export const OFFSETS = {
  before: -30,
  tourStart: 0,
  tourEnd: 60,
  after: 75,
  attraction: 150,
  /** How long we assume the last stop takes, for opening-hours checks. */
  attractionVisit: 60,
} as const;

export const EARLIEST_TOUR = "09:00";
export const LATEST_TOUR = "19:00";
export const EXAMPLE_TOUR = "11:00";

/** "HH:MM" (or "24:00") → minutes since midnight. */
export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** Minutes since midnight → "HH:MM". */
export function toHHMM(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export type PartOfDay = "morning" | "afternoon" | "evening";

/** Minutes since midnight → part of day: before noon, noon–4:59 PM, 5 PM on. */
export function partOfDay(minutes: number): PartOfDay {
  if (minutes < 12 * 60) return "morning";
  if (minutes < 17 * 60) return "afternoon";
  return "evening";
}

/** Minutes since midnight → "10:30 AM". */
export function formatTime(minutes: number): string {
  const wrapped = ((minutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h24 < 12 ? "AM" : "PM"}`;
}

// ─── Link parameters ─────────────────────────────────────────────────────────

export type RawSearchParams = Record<string, string | string[] | undefined>;

export type TourDate = {
  /** "YYYY-MM-DD" */
  iso: string;
  weekday: Weekday;
  /** "Sunday, March 14, 2027" */
  label: string;
};

/** Places staff chose for each slot (place ids); null means pick automatically. */
export type PlacePicks = { before: string | null; after: string | null; attraction: string | null };

export const NO_PICKS: PlacePicks = { before: null, after: null, attraction: null };

/** Link parameter for each slot's chosen place. */
const PICK_PARAMS = { before: "before", after: "after", attraction: "last" } as const;

export type TourParams = {
  /** Normalized "HH:MM". */
  time: string;
  minutes: number;
  date: TourDate | null;
  names: string | null;
  /** True when the link had no usable time and we fell back to the example. */
  isExample: boolean;
  /** Places staff chose; unknown ids in the link are ignored. */
  picks: PlacePicks;
};

const MAX_NAMES = 60;

const timeSchema = z
  .string()
  .trim()
  .regex(/^([01]?\d|2[0-3]):[0-5]\d$/)
  .transform((t) => toHHMM(toMinutes(t)))
  .refine((t) => toMinutes(t) >= toMinutes(EARLIEST_TOUR) && toMinutes(t) <= toMinutes(LATEST_TOUR));

export const dateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .transform((iso, ctx) => {
    const [y, m, d] = iso.split("-").map(Number);
    const utc = new Date(Date.UTC(y, m - 1, d));
    // Reject dates that roll over, e.g. 2027-02-30 → March 2.
    if (utc.getUTCFullYear() !== y || utc.getUTCMonth() !== m - 1 || utc.getUTCDate() !== d) {
      ctx.addIssue({ code: "custom", message: "Not a real calendar date." });
      return z.NEVER;
    }
    const label = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(utc);
    return { iso, weekday: utc.getUTCDay() as Weekday, label } satisfies TourDate;
  });

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Check one tour time, e.g. from the on-page time input. Returns "HH:MM" or null. */
export function parseTourTime(value: string | undefined): string | null {
  const parsed = timeSchema.safeParse(value ?? "");
  return parsed.success ? parsed.data : null;
}

/** Turn raw link params into safe, validated tour details. Never throws. */
export function parseTourParams(raw: RawSearchParams): TourParams {
  const time = parseTourTime(first(raw.time));
  const date = dateSchema.safeParse(first(raw.date) ?? "");
  const names = (first(raw.names) ?? "").trim().slice(0, MAX_NAMES).trim();

  const finalTime = time ?? EXAMPLE_TOUR;
  const pick = (name: string) => {
    const id = first(raw[name])?.trim();
    return id && defaultPlaces.some((p) => p.id === id) ? id : null;
  };
  return {
    time: finalTime,
    minutes: toMinutes(finalTime),
    date: date.success ? date.data : null,
    names: names || null,
    isExample: time === null,
    picks: { before: pick(PICK_PARAMS.before), after: pick(PICK_PARAMS.after), attraction: pick(PICK_PARAMS.attraction) },
  };
}

/**
 * Build a couple's tour-day link, e.g. for staff to paste into a confirmation email.
 * Only includes parameters that are set; values are percent-encoded (spaces as %20).
 */
export function buildTourDayUrl(
  origin: string,
  details: { time: string; date?: string | null; names?: string | null; picks?: PlacePicks },
): string {
  const params: [string, string][] = [["time", details.time]];
  if (details.date) params.push(["date", details.date]);
  const names = details.names?.trim();
  if (names) params.push(["names", names]);
  for (const slot of ["before", "after", "attraction"] as const) {
    const id = details.picks?.[slot];
    if (id) params.push([PICK_PARAMS[slot], id]);
  }
  // ":" is legal in a query string; leaving it readable makes links easier to check by eye.
  const query = params.map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%3A/gi, ":")}`).join("&");
  return `${origin.replace(/\/+$/, "")}/tour-day?${query}`;
}

// ─── Bands and opening hours ─────────────────────────────────────────────────

export function getBand(minutes: number, bands: TimeBand[] = defaultBands): TimeBand {
  const band = bands.find((b) => minutes >= toMinutes(b.from) && minutes <= toMinutes(b.to));
  if (!band) throw new Error(`No time band covers ${toHHMM(minutes)}`);
  return band;
}

export type Window = { start: number; end: number };

/** Without a date, a place counts as open if the window fits its hours on at least this many days. */
export const MIN_OPEN_DAYS_WITHOUT_DATE = 4;

/** The day a check is for: a full tour date, just a weekday, or unknown (null). */
export type Day = TourDate | Weekday | null;

const fits = (range: readonly [string, string] | null | undefined, window: Window): boolean =>
  !!range && toMinutes(range[0]) <= window.start && window.end <= toMinutes(range[1]);

/** Is "YYYY-MM-DD" inside a yearly "MM-DD" season (inclusive; may wrap past New Year)? */
export function inSeason(iso: string, season: { from: string; to: string }): boolean {
  const md = iso.slice(5);
  return season.from <= season.to ? season.from <= md && md <= season.to : md >= season.from || md <= season.to;
}

/**
 * Is `place` open for the whole visit window on that day? With no date, a place
 * counts as open if the window fits its hours on most weekdays. Seasonal places
 * need a real date inside their season.
 */
export function isOpen(place: Place, window: Window, day: Day = null): boolean {
  if (typeof day === "object" && day !== null) {
    if (place.season && !inSeason(day.iso, place.season)) return false;
    if (place.dateHours && day.iso in place.dateHours) return fits(place.dateHours[day.iso], window);
    return fits(place.hours[day.weekday], window);
  }
  if (place.season) return false;
  if (day !== null) return fits(place.hours[day], window);
  const days = ([0, 1, 2, 3, 4, 5, 6] as const).filter((d) => fits(place.hours[d], window));
  return days.length >= MIN_OPEN_DAYS_WITHOUT_DATE;
}

/**
 * First open place, trying categories in order and places in list order within
 * each category. Returns the place with the category it was picked for.
 */
export function pickPlace(
  categories: readonly PlaceCategory[],
  window: Window,
  day: Day,
  places: Place[] = defaultPlaces,
): { place: Place; category: PlaceCategory } | null {
  for (const category of categories) {
    const place = places.find((p) => p.categories.includes(category) && isOpen(p, window, day));
    if (place) return { place, category };
  }
  return null;
}

// ─── Itinerary ───────────────────────────────────────────────────────────────

export type StopKey = "before" | "tour" | "after" | "attraction";

export type Stop = {
  key: StopKey;
  minutes: number;
  /** "10:30 AM" */
  time: string;
  kind: "venue" | "place" | "fallback";
  /** e.g. "Coffee", "Venue tour", "Beer", "Shopping" */
  label: string;
  placeId: string | null;
  name: string;
  description: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  distanceFromVenue: string | null;
  website: string | null;
  directionsUrl: string | null;
  /** 1-based map pin number; null for stops without a location. */
  pin: number | null;
};

export type Itinerary = {
  band: TimeBand["id"];
  stops: Stop[];
  attraction: AttractionCategory | null;
  availableAttractions: AttractionCategory[];
};

export function directionsUrl(address: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}

function windows(minutes: number) {
  return {
    before: { start: minutes + OFFSETS.before, end: minutes + OFFSETS.tourStart },
    after: { start: minutes + OFFSETS.after, end: minutes + OFFSETS.attraction },
    attraction: {
      start: minutes + OFFSETS.attraction,
      end: minutes + OFFSETS.attraction + OFFSETS.attractionVisit,
    },
  };
}

/** Attraction categories with at least one place open for the closing slot, in the band's order. */
export function availableAttractions(
  params: Pick<TourParams, "minutes" | "date">,
  places: Place[] = defaultPlaces,
): AttractionCategory[] {
  const band = getBand(params.minutes);
  const window = windows(params.minutes).attraction;
  return band.attractions.filter((c) => pickPlace([c], window, params.date, places) !== null);
}

function placeStop(key: StopKey, minutes: number, label: string, place: Place): Omit<Stop, "pin"> {
  return {
    key,
    minutes,
    time: formatTime(minutes),
    kind: "place",
    label,
    placeId: place.id,
    name: place.name,
    description: place.description,
    address: place.address,
    lat: place.lat,
    lng: place.lng,
    distanceFromVenue: place.distanceFromVenue,
    website: place.website ?? null,
    directionsUrl: directionsUrl(place.address),
  };
}

function fallback(key: StopKey, minutes: number): Omit<Stop, "pin"> {
  return {
    key,
    minutes,
    time: formatTime(minutes),
    kind: "fallback",
    label: "Free time",
    placeId: null,
    name: fallbackStop.name,
    description: fallbackStop.description,
    address: null,
    lat: null,
    lng: null,
    distanceFromVenue: null,
    website: null,
    directionsUrl: null,
  };
}

const slotLabel = (slot: "before" | "after", category: PlaceCategory): string =>
  (stopLabels[slot] as Record<string, string>)[category] ?? category;

/** Stop labels for a place staff chose, by its first category that has none in the slot. */
const categoryLabels: Record<PlaceCategory, string> = {
  coffee: "Coffee",
  bakery: "Sweet treat",
  lunch: "Lunch",
  brewery: "Beer",
  drinks: "Drinks",
  dinner: "Dinner",
  ...attractionLabels,
};

const isAttraction = (c: PlaceCategory): c is AttractionCategory => c in attractionLabels;

/** The label a chosen place gets in a slot: the slot's own wording when the place fits it, else its category. */
function pickedLabel(slot: "before" | "after" | "attraction", place: Place, band: TimeBand): string {
  if (slot === "attraction") {
    const category = place.categories.find(isAttraction) ?? place.categories[0];
    return categoryLabels[category];
  }
  const fitting = place.categories.find((c) => band[slot].includes(c));
  return fitting ? slotLabel(slot, fitting) : categoryLabels[place.categories[0]];
}

/** Is a place open for a slot's window? For warning staff about a choice; the couple's page shows it regardless. */
export function isOpenForSlot(placeId: string, slot: "before" | "after" | "attraction", params: Pick<TourParams, "minutes" | "date">): boolean {
  const place = defaultPlaces.find((p) => p.id === placeId);
  return place ? isOpen(place, windows(params.minutes)[slot], params.date) : false;
}

/**
 * Build the itinerary for a tour. `attraction` is the couple's choice; if it is
 * missing or not open at that time, the band's first available one is used.
 */
export function buildItinerary(
  params: Pick<TourParams, "minutes" | "date"> & { picks?: PlacePicks },
  attraction?: AttractionCategory | null,
  places: Place[] = defaultPlaces,
): Itinerary {
  const { minutes } = params;
  const day = params.date;
  const band = getBand(minutes);
  const w = windows(minutes);

  // Staff choices win over the automatic picks, even if the place looks closed then.
  const picked = (slot: keyof PlacePicks) => {
    const id = params.picks?.[slot];
    return id ? (places.find((p) => p.id === id) ?? null) : null;
  };
  const pickedBefore = picked("before");
  const pickedAfter = picked("after");
  const pickedLast = picked("attraction");

  const before = pickedBefore
    ? { place: pickedBefore, label: pickedLabel("before", pickedBefore, band) }
    : (() => {
        const p = pickPlace(band.before, w.before, day, places);
        return p ? { place: p.place, label: slotLabel("before", p.category) } : null;
      })();
  const after = pickedAfter
    ? { place: pickedAfter, label: pickedLabel("after", pickedAfter, band) }
    : (() => {
        const p = pickPlace(band.after, w.after, day, places);
        return p ? { place: p.place, label: slotLabel("after", p.category) } : null;
      })();

  // A chosen last stop is fixed: no attraction picker for the couple.
  const available = pickedLast ? [] : availableAttractions(params, places);
  const chosen = pickedLast
    ? (pickedLast.categories.find(isAttraction) ?? null)
    : attraction && available.includes(attraction)
      ? attraction
      : (available[0] ?? null);
  const attractionPick = pickedLast ? { place: pickedLast } : chosen ? pickPlace([chosen], w.attraction, day, places) : null;

  const tourStart = minutes + OFFSETS.tourStart;
  const stops: Omit<Stop, "pin">[] = [
    before ? placeStop("before", w.before.start, before.label, before.place) : fallback("before", w.before.start),
    {
      key: "tour",
      minutes: tourStart,
      time: formatTime(tourStart),
      kind: "venue",
      label: "Venue tour",
      placeId: venue.id,
      name: venue.name,
      description: venue.description,
      address: venue.address,
      lat: venue.lat,
      lng: venue.lng,
      distanceFromVenue: null,
      website: null,
      directionsUrl: directionsUrl(venue.address),
    },
    after ? placeStop("after", w.after.start, after.label, after.place) : fallback("after", w.after.start),
    pickedLast
      ? placeStop("attraction", w.attraction.start, pickedLabel("attraction", pickedLast, band), pickedLast)
      : attractionPick && chosen
        ? placeStop("attraction", w.attraction.start, attractionLabels[chosen], attractionPick.place)
        : fallback("attraction", w.attraction.start),
  ];

  let pin = 0;
  return {
    band: band.id,
    attraction: pickedLast ? chosen : attractionPick ? chosen : null,
    availableAttractions: available,
    stops: stops.map((s) => ({ ...s, pin: s.lat !== null ? ++pin : null })),
  };
}
