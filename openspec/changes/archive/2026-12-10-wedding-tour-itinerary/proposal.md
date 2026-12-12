# Proposal

## Why

Couples often drive in from across Chicagoland for a venue tour of The Poppy Estate, and they arrive with no sense of downtown Aurora. A personalized "tour day" itinerary built around their appointment turns the tour into a half-day outing. It shows off the walkable historic district around 251 S River St and gives staff something polished to send in every tour confirmation.

## What Changes

- New public page at `/tour-day` that builds a timed itinerary around a tour time read from the link (e.g. `/tour-day?time=11:00&date=2027-03-14&names=Sam+%26+Alex`). Staff paste this link into the tour confirmation email.
- The itinerary is **time-aware**: the stops before and after the tour depend on the time of day. For example, a morning tour gets coffee before and a brewery lunch after. An evening tour gets a drink before and dinner after.
- The final stop is an attraction the couple chooses from categories (shopping, casino, park, theater). Changing the choice updates the itinerary and the map in place.
- One interactive map (Leaflet + OpenStreetMap tiles, no API key) shows a numbered pin for each stop, with the venue highlighted. Each stop also has "Directions" (opens Google or Apple Maps) and website links.
- The page also has a time picker, so a couple (or staff, while writing the email) can change the tour time without editing the URL.
- A curated starter list of real downtown Aurora businesses and attractions goes in a static content file, following the existing `src/content/*.ts` pattern. Staff review it before launch.
- The page is noindexed and left out of the sitemap, since it is a link-only page tied to an appointment.

## Capabilities

### New Capabilities
- `tour-day-itinerary`: Builds a timed, personalized itinerary around a scheduled venue tour from link parameters, using time-of-day rules and a curated list of local places, and shows it as an interactive map and timeline.

### Modified Capabilities
<!-- None: no existing specs in openspec/specs/. -->

## Impact

- **New code**: `src/app/tour-day/page.tsx`, `src/components/TourDayView.tsx`, a client-only map component, `src/content/tourDay.ts` (places + time rules), `src/lib/itinerary.ts` (pure scheduling logic).
- **Dependencies**: adds `leaflet` and `@types/leaflet` (and optionally `react-leaflet`). Map tiles are loaded from OpenStreetMap servers at runtime, subject to the OSM tile usage policy and its attribution requirement.
- **Content ownership**: business hours and addresses change. The places list needs an owner and a periodic review. Coordinates must be checked against a map before launch.
- **Operations**: staff send a link per tour (manually at first). No changes to the contact form, email sending, or Sanity.
- **Out of scope**: booking or scheduling tours online, live business hours or reservations, Sanity-managed places (possible follow-up once the Sanity integration is done), and sending the itinerary by email automatically.
