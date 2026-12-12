# Tasks

## 1. Setup

- [x] 1.1 Add `leaflet`, `@types/leaflet` and dev-only `vitest`, plus an `"test": "vitest run"` script in package.json. Verify with `npm install` and `npm test` (exits 0 with no tests yet, or with `--passWithNoTests`).

## 2. Places content

- [x] 2.1 Create `src/content/tourDay.ts` with the `Place`, `PlaceCategory` and `Hours` types, the time-of-day `bands`, per-band attraction order, and page copy (heading, intro, example notice, recommendation footnote). Verify that `npx tsc --noEmit` passes.
- [x] 2.2 Add the starter places from design.md §6, each with address, lat/lng, distance from the venue, website, weekly hours and `lastVerified`. Check each address and coordinate on a map, and confirm Hollywood Casino Aurora's current location. Verify by listing every place with the source checked in the PR description.
- [x] 2.3 Add a vitest content test asserting that every place has coordinates inside an Aurora bounding box, valid `HH:MM` hours with open < close, at least one place per slot category used by `bands`, and a unique `id`. Verify that `npm test` passes.

## 3. Itinerary logic (`src/lib/itinerary.ts`)

- [x] 3.1 Implement `parseTourParams` (zod): `time` from 09:00 to 19:00, real calendar `date`, `names` trimmed to ≤60 chars. Invalid or missing `time` falls back to the 11:00 example with `isExample: true`. Verify with unit tests for valid input, 09:00/19:00 boundaries, `19:01`, `03:00`, garbage, `2027-02-30`, and over-long names.
- [x] 3.2 Implement time helpers (minutes-since-midnight, 12-hour formatting) and the offset constants (−30, 0–60, +75, +150). Verify with a unit test that an 11:00 tour yields 10:30 AM / 11:00 AM / 12:15 PM / 1:30 PM.
- [x] 3.3 Implement the band lookup and the before/after category selection. Verify with unit tests that 10:00 gives coffee → lunch/brewery, 14:00 gives coffee/bakery → brewery, and 17:30 gives drinks → dinner.
- [x] 3.4 Implement `isOpen(place, window, weekday?)`, which checks a specific weekday when a date is given and otherwise requires the window to be open on ≥4 of 7 days. Also implement first-open-place selection with the "Explore downtown" fallback. Verify with unit tests for a Monday-closed brewery being skipped, nothing open → fallback, and the no-date rule.
- [x] 3.5 Implement `availableAttractions` and `buildItinerary(params, attraction?)`, which returns ordered stops (time label, place or fallback, kind, pin number, directions URL). Verify with unit tests that the park is excluded after closing, the default attraction follows band order, and the venue stop is always present with the venue address.

## 4. Page and UI

- [x] 4.1 Create `src/app/tour-day/page.tsx`: await `searchParams`, parse, build the initial itinerary, and render it in `PageShell` with `getMetadata` + `robots: { index: false, follow: false }`. Verify by loading `/tour-day?time=11:00&names=Sam%20%26%20Alex` in `npm run dev`, which shows the greeting and four stops in the server HTML (`curl` the page and grep the stop names) along with the `noindex` meta tag.
- [x] 4.2 Build `src/components/TourDayView.tsx` (client): a greeting and date, the example notice when `isExample`, a tour-time input, attraction category buttons (only the available ones), and the timeline list with time, name, description, address, distance, Directions and Website links. Style it to match the existing pages (Tailwind, site fonts). Verify in the browser that changing the time rebuilds the list, keeps other parameters, and updates `time=` in the URL without a reload, and that switching the attraction updates the last stop.
- [x] 4.3 Build `src/components/TourDayMap.tsx` (Leaflet, loaded via `next/dynamic` `ssr:false` inside the client view): OSM tiles with attribution, numbered `divIcon` pins, a distinct venue pin, fit-to-bounds, and a selected stop that pans to and opens its pin. Verify in the browser that the pins match the list numbering, update when the attraction changes, and that a selected list item focuses its pin.
- [x] 4.4 Make the page work without the map: if the map module fails, the list still shows (error boundary or fallback). Verify by blocking `tile.openstreetmap.org` and the map chunk in DevTools and checking that the list and directions links remain usable.
- [x] 4.5 Accessibility and mobile: keyboard-operable time input and attraction buttons with visible focus, the map given an `aria-label` and treated as supplementary, and a single-column layout at 360px. Verify by tabbing through the page and with a 360px viewport screenshot (Playwright or DevTools).
- [x] 4.6 Add an XSS check: open `/tour-day?time=11:00&names=<script>alert(1)</script>` and confirm the text renders escaped and no alert fires.

## 5. Integration

- [x] 5.1 Confirm `/tour-day` is not in `src/app/sitemap.ts` output and that the robots meta says `noindex`. Verify by fetching `/sitemap.xml` and the page HTML.
- [x] 5.2 Add a short staff how-to (in `README.md` under a "Tour-day itinerary links" heading) covering the link format, an example, and how to update places and review `lastVerified`. Verify that the example link in the README works when pasted into the running site.
- [x] 5.3 Run `npm run lint`, `npx tsc --noEmit`, `npm test` and `npm run build`. Verify that all pass.
