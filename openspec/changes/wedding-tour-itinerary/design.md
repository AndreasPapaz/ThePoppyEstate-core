# Design

## Context

- The site is Next.js 16 App Router + React 19 + Tailwind v4. Page copy lives in typed static modules under `src/content/*.ts`, rendered by `src/components/*View.tsx` inside `PageShell`. Sanity is scaffolded but not wired up, so content stays static.
- Tours are booked by appointment through the contact form. There is no booking system, so the itinerary is delivered as a link staff paste into the confirmation email (see proposal.md).
- In Next 16, `searchParams` is a `Promise` and must be awaited in `page.tsx`. `next/dynamic` with `ssr: false` is only allowed inside a Client Component (`node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md`).
- The venue is at 251 S River St, Aurora, IL 60506 (`siteConfig.address`). `VENUE_TIME_ZONE = "America/Chicago"` already exists in `src/app/contact/schema.ts`.
- The home page already embeds a single Google Maps iframe for the venue.

## Goals / Non-Goals

**Goals:**
- Scheduling logic is a pure, deterministic function (`params → itinerary`) that can be unit tested without React or a browser.
- Server-rendered itinerary list, so it works with JS disabled or the map broken. The map is a progressive enhancement.
- Staff can edit places and rules in one content file without touching logic.

**Non-Goals:**
- Live hours, ratings or availability from third-party APIs (Google Places, Yelp).
- Route optimization or travel-time calculation. Distances are precomputed and stored in content.
- Signed or expiring links. The link carries no secrets.

## Decisions

### 1. Route and parameters: `/tour-day?time=HH:MM&date=YYYY-MM-DD&names=…`
Plain query parameters are readable, easy for staff to build by hand, and easy to change. The alternatives were an opaque encoded token (no benefit, since nothing is private) and a per-tour record in Sanity or a database (needs storage and an admin UI, which is overkill for now). Parsing and validation use `zod`, already a dependency, in `src/lib/itinerary.ts`.

### 2. Server page + client island
- `src/app/tour-day/page.tsx` (Server Component): awaits `searchParams`, parses them, and builds the initial itinerary. Metadata comes from `getMetadata` plus `robots: { index: false, follow: false }`.
- `src/components/TourDayView.tsx` (Client Component): holds `time` and `attraction` state, seeded from server props. It calls the same pure `buildItinerary` on change and writes `time` to the URL with `window.history.replaceState` (which Next 16 supports and keeps in sync with `useSearchParams`), avoiding a server round-trip and a scroll jump.
- `src/components/TourDayMap.tsx`: loaded with `dynamic(() => import(…), { ssr: false })` from inside the client view, because Leaflet touches `window`.

The alternative was making the whole page client-side. It was rejected because the list would flash on load and the page would fail without JS.

### 3. Map: Leaflet + OpenStreetMap tiles (user choice)
Plain `leaflet` with a small wrapper is preferred over `react-leaflet`, which is one more dependency to keep up to date and adds little for under 10 markers. Markers are `L.divIcon`s styled with Tailwind classes (numbered circles, with a poppy accent for the venue), which avoids Leaflet's default marker image path issues with bundlers. The map is fit to the bounds of all pins, and attribution is kept on (an OSM requirement). Leaflet's CSS is imported in the map module.

### 4. Content model (`src/content/tourDay.ts`)
```ts
type PlaceCategory = "coffee" | "bakery" | "lunch" | "brewery" | "drinks" | "dinner"
  | "shopping" | "casino" | "park" | "theater";
type Hours = Partial<Record<0|1|2|3|4|5|6, [open: string, close: string] | null>>; // 0 = Sunday; null = closed
type Place = {
  id: string; name: string; categories: PlaceCategory[];
  description: string; address: string; lat: number; lng: number;
  distanceFromVenue: string;      // e.g. "4 min walk", "12 min drive"
  website?: string; hours: Hours; // default/typical weekly hours
};
```
Places are listed in priority order within each category, and the first open place wins. The time-of-day bands and the categories for each slot are data in the same file, so changing what a band suggests is a content edit:
```ts
const bands = [
  { from: "09:00", to: "11:59", before: ["coffee"], after: ["lunch", "brewery"] },
  { from: "12:00", to: "15:59", before: ["coffee", "bakery"], after: ["brewery"] },
  { from: "16:00", to: "19:00", before: ["drinks"], after: ["dinner"] },
];
const attractionOrder = { morning: ["park","shopping","theater","casino"], … };
```
Without a date, the "general hours" check counts a place as open if its hours cover the visit window on at least 4 of 7 weekdays. This avoids recommending places that are rarely open without needing a date.

### 5. Offsets are constants
`BEFORE = -30`, `TOUR = 0..60`, `AFTER = +75`, `ATTRACTION = +150` minutes, all exported constants. Time arithmetic uses minutes-since-midnight integers. No `Date` objects are needed for the timeline, since everything is venue-local wall time. The `date` is only used for its weekday and display, parsed as a calendar date with no time zone conversion.

### 6. Starter places (researched, to be verified by staff)
Candidates near 251 S River St. Coordinates, hours and status must be confirmed during implementation (task 2.x):

| Category | Candidates |
|---|---|
| coffee | Endiro Coffee (29 W New York St), Society 57, Tredwell Coffee, Dapper Brews Coffee (River St) |
| bakery | La France Bakery (118 E Galena Blvd) |
| lunch / brewery | Two Brothers Roundhouse (205 N Broadway), McCarty Mills Taproom (140 S River St #108), Tavern on Broadway (35 S Broadway) |
| drinks | Ballydoyle Irish Pub (83 S LaSalle St), Two Brothers Roundhouse |
| dinner | Arthouse (5 E Galena Blvd), La Quinta de los Reyes, Two Brothers Roundhouse |
| theater | Paramount Theatre (23 E Galena Blvd) |
| casino | Hollywood Casino Aurora (being relocated; confirm current address) |
| park | Phillips Park & Zoo |
| shopping | Chicago Premium Outlets |

Viator Coffee Co. (a preferred vendor) is a mobile cart, not a storefront, so it is not a stop.

### 7. Testing
The project has no unit test runner yet. Add `vitest` (dev only) for `src/lib/itinerary.ts`: parsing, bands, offsets, hours filtering and fallbacks. Check the page in a browser with the existing `playwright` dependency, or by hand.

### 8. Directions links
`https://www.google.com/maps/dir/?api=1&destination=<encoded address>` works on every platform and opens the native app on mobile. Opening Apple Maps on iOS is a possible later enhancement.

## Risks / Trade-offs

- [Stale business data: closures, moves, changed hours] → Each place has a `lastVerified` date in content, and a README note asks staff to review it quarterly. The casino relocation is flagged explicitly.
- [OSM tile usage policy: no heavy use, attribution required] → The page has very low traffic, and attribution is kept on. If traffic grows, switch the tile URL to a commercial provider (one constant).
- [Wrong coordinates put pins in the wrong place] → Verify each coordinate by checking it in a map during implementation. The test suite asserts that all coordinates fall within an Aurora bounding box.
- [The time-aware rules may suggest something odd at edge times, e.g. a 19:00 tour puts the attraction at 21:30] → The opening-hours filter removes closed attractions. If none remain, the slot becomes "Explore downtown" instead.
- [Recommending businesses implies endorsement] → A small footnote says suggestions are local favorites, not sponsored, and that hours can change.

## Migration Plan

Purely additive: a new route, content and dependency. Deploy as usual. Rollback means removing the route; no data is involved. Staff start including the link in confirmation emails once content has been verified.

## Open Questions

- Should the link also go into the automated contact-form auto-reply (`src/lib/email.ts`) once a tour time is known? That is deferred, since tour times are set after the inquiry.
- Exact page copy and hero image. Placeholder copy is fine until staff review it.
