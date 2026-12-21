# Proposal

## Why

Couples can't picture their wedding day until staff build a "Day of Schedule" by hand from the plated or buffet template. Every row in those templates is a fixed number of minutes after the start time, so a tool can build the timeline instantly. Couples can then try their own start time and cultural or religious moments before talking to us.

## What Changes

- New unlisted page `/dayof-itinerary` where a couple builds their wedding-day timeline. Couples reach it only by its full URL: there are no links to it, it is marked `noindex`, and it is left out of the sitemap.
- Inputs: onsite ceremony or reception only, start time, plated or buffet dinner, optional wedding date and names, and a rehearsal toggle (onsite, placeholder only). Every event is estimated at 7 hours; there is no length choice.
- The timeline is calculated from the start time using the existing templates. The open dance floor is the only part that stretches, so the event's end time stays fixed.
- Couples and staff can save the timeline as a PDF laid out like the "Day of Schedule" template. The staff PDF includes the behind-the-scenes rows.
- Couples can add custom events (description, time, optional duration) by drag and drop, with a time field as a fallback. An event with no duration is a note and moves nothing. An event with a duration moves the later rows and shrinks the dance floor, with a warning when dancing drops below 90 minutes.
- All choices are kept in the URL, like `/tour-day`, so a timeline can be bookmarked or sent to us.
- New staff tool `/admin/dayof-itinerary`, behind admin login and listed on the admin home. It reads the same URL parameters and shows the same timeline, including the behind-the-scenes rows couples also see (venue access, vendor arrival, bar closes/reopens, salads pre-set, TPE closes), with staff choosing the venue access time and able to make any row staff-only.

Out of scope: saving timelines to a database, and changes to how timelines are shared.

## Capabilities

### New Capabilities
- `dayof-itinerary`: building a couple's wedding-day timeline from start time, ceremony and dinner style, including custom events, the couple view, the staff view and the PDF download.

### Modified Capabilities
- None.

## Impact

- New routes: `src/app/dayof-itinerary/page.tsx` and `src/app/admin/dayof-itinerary/page.tsx`, plus PDF route handlers under each (`.../pdf`), with their asset tracing added to `next.config.ts`.
- New pure timeline engine and URL parsing in `src/lib/` with Vitest tests, following `src/lib/itinerary.ts`.
- New client components for the builder and timeline in `src/components/`.
- `src/app/admin/page.tsx` gets a new tool tile. `src/app/sitemap.ts` stays unchanged.
- Possibly one new dependency for accessible, touch-friendly drag and drop (see design).
