# Design

## Context

See proposal.md (Why) and `specs/dayof-itinerary/spec.md` for the required behavior and exact row offsets.

The closest existing feature is `/tour-day`:
- `src/lib/itinerary.ts` holds pure, Vitest-tested functions: time math, `parseTourParams`, `buildTourDayUrl`.
- `src/app/tour-day/page.tsx` is a server page that parses `searchParams`, sets `robots: noindex`, and hands the result to a client view inside `BrandShell`.
- Admin tools live at `src/app/admin/<tool>/page.tsx`, call `requireAdmin()`, use `AdminHeader`, and are listed in the `tools` array of `src/app/admin/page.tsx`.

The new feature follows the same shape. One difference: here the couple edits the timeline on the page. On `/tour-day` it is read-only.

This repo runs Next.js 16.2. Before coding, check `node_modules/next/dist/docs/` for anything that touches `searchParams`, client navigation and URL updates.

## Goals / Non-Goals

**Goals:**
- One pure engine that produces the timeline for both views, so the couple and staff views can never disagree.
- Template rows kept as data, so adjusting a row's wording or offset is a one-line edit.
- Drag and drop that also works on touch screens and by keyboard.

**Non-Goals:**
- Storing timelines on the server, or accounts.
- Couples editing or deleting template rows (only custom events are editable).
- PDF export (a follow-up).

## Decisions

### 1. Template as data with anchors and audiences

Each template row is `{ id, label, offset, anchor, audience, kind, services?, eventTypes? }`:
- `anchor: "start" | "end"`. Start-anchored rows are `start + offset`. End-anchored rows (last call −30, bar closes −15, party over 0, TPE closes +60) are `end + offset`, where `end = start + 7 × 60` (every event is estimated at 7 hours). This is the whole "only dancing stretches" rule: neither group knows about the other, and the gap between them is the dance floor.
- `audience: "couple" | "staff"`. The couple view filters to `couple`; the staff view shows both.
- `kind: "row" | "note"`. Notes are the italic sub-lines in the templates (bridal-suite apps, parent dances, vendor arrival).
- `services` limits a row to plated or buffet. `eventTypes` limits a row to ceremony or reception.

The template offsets are written relative to the ceremony start. Reception only drops the ceremony row, relabels the cocktail row, and subtracts 30 from every start-anchored offset after the ceremony. This is done with one transform, not a second template, so the two never drift apart.

*Alternative considered:* two hand-written templates (plated, buffet) per event type, four in all. Rejected because a wording change would need four edits.

### 2. Custom events fold in as a single ordered pass

`buildTimeline(choices, customEvents)`:
1. Build the template rows with their base times.
2. Sort custom events by time (keeping entry order for ties).
3. Walk the custom events. For each one with a duration, timed `start ≤ t < openDanceFloor` (where the open dance floor is its *current*, already-shifted time): add its duration to every start-anchored row whose current time is `≥ t`, up to and including the open dance floor. A custom event at the same time as a template row therefore pushes that row and comes before it.
4. Events during open dancing (`openDanceFloor ≤ t < lastCall`) move nothing. Their duration is subtracted from dancing time.
5. Events before the start, at or after last call, or with no duration move nothing.
6. Dancing time = `lastCall − openDanceFloor − (durations of events during dancing)`.
7. Return `{ rows, dancingMinutes, warnings }`, merged and sorted by time, with custom events before template rows at equal times.

Validation (`after party end` → reject, `dancing < 0` → reject, `dancing < 90` → warn) uses the same function. To add an event, the UI first builds the timeline *with* it and accepts it only if there is no rejection.

All times are minutes from midnight on the wedding day and may exceed 1440. Formatting wraps them for display (`12:00am`, `1:00am`). Reuse `formatTime`, `toMinutes` and `toHHMM` from `src/lib/itinerary.ts` if they handle values above 1440, or extend them with tests.

### 3. URL format

All in the query string, parsed on the server and re-encoded on the client:

| Param | Values | Default |
|---|---|---|
| `type` | `ceremony` \| `reception` | `ceremony` |
| `start` | `HH:MM`, 10:00–18:00, 5-min steps | `17:00` |
| `service` | `plated` \| `buffet` | `plated` |
| `rehearsal` | `1` | off |
| `date` | `YYYY-MM-DD` | none |
| `names` | text, trimmed, ≤ 60 chars | none |
| `ev` (repeatable, ≤ 8) | `HH:MM~minutes~description` | none |
| `access` (staff only) | `HH:MM` | `12:00` |

The `ev` description is URL-encoded by `URLSearchParams`, so `~` inside a description is safe. Parse on the first two `~` only. Each `ev` is validated on its own and dropped if invalid. `access` is read only by the admin page and is never written by the couple page's copy-link.

The client keeps state in React and mirrors it to the URL with `history.replaceState`, without a navigation or server round-trip. The copy-link button copies the canonical URL built by `buildDayOfUrl(choices)`.

*Alternative considered:* compressed or base64 state. Rejected because readable params are easier to support ("change `hours=6` to 7") and stay well under URL length limits with at most 8 events of 60 characters.

### 4. One builder component with a `mode`

`DayOfBuilder` (client) takes `{ initial, mode: "couple" | "staff" }`:
- `couple`: filters staff-only rows, hides the venue-access control, uses friendly copy. The behind-the-scenes template rows (venue access, vendor arrival, bar closes/reopens, salads pre-set, TPE closes) default to everyone, so couples see them; `coupleChoices` pins venue access and vendor arrival to the staff-chosen access time when it isn't the default, since couple links don't carry `access`.
- `staff`: shows staff-only rows with a distinct style (for example a muted "Behind the scenes" tag), the venue-access select, and a "Paste a couple's link" field. The field parses the pasted URL's query with the same parser and replaces the current state.

The public page renders inside `BrandShell`. The admin page renders inside the admin layout with `AdminHeader`, like `/admin/tour-day`.

### 5. Drag and drop: `@dnd-kit` for pointer and touch, own arrow-key moves for keyboard

Use `@dnd-kit/core` for pointer and touch dragging. Native HTML5 drag and drop is unreliable on mobile Safari, and couples will often be on phones.

Keyboard: dnd-kit's keyboard sensor was tried and dropped. It nudges by pixels and scrolls the page instead of moving once the item passes mid-screen, which made "one row up" unreliable. Instead, a focused drag handle takes Up/Down and moves its event before the previous row, or past the next row, whose time differs, and a polite live region announces the new time. Drag announcements are rewritten in plain words ("Tea ceremony would start at 7:05pm").

Model: template rows are fixed drop targets (the slots between rows). Custom events are draggable, both from an "Add event" tray and from their current position. On drop, the event's time = the time of the row below the slot. The engine then recalculates, so drag is only a way of setting the time, and the time field is the equivalent fallback. This keeps a single source of truth (the time), and dragging can never produce an order the engine disagrees with.

*Alternative considered:* a free-form ordered list where position is the truth. Rejected because it conflicts with "the timeline sorts by time" and creates two sources of truth.

### 6. PDF download: GET route handlers with `@react-pdf/renderer`

`/dayof-itinerary/pdf?<same query>` and `/admin/dayof-itinerary/pdf?<same query>` parse the query with `parseDayOfParams`, build the timeline with `buildTimeline` (couple or staff mode) and render it with a `DayOfPdf` document, returning `application/pdf` as an attachment with `X-Robots-Tag: noindex`. The staff route calls `requireAdmin()` first. The download control is a plain link built from the current query, so the PDF always matches the page and needs no client-side PDF code or base64 round-trip.

The layout follows the "Day of Schedule" template: logo and title between rules, a "rehearsal day" block when on, then "wedding day" with the date in the left column and a time column plus labels on the right. Notes are italic without a time, and the couple's own moments are marked. It reuses the DM Sans fonts and logo in `src/lib/quote/assets`, which `next.config.ts` traces into the two new routes.

*Alternative considered:* a Server Action returning base64, as the quote PDFs do. Rejected because the couple page is public and link-shaped, and a GET link is simpler and works with "Save link as".

### 7. Staff edit mode: per-row overrides

`DayOfChoices.overrides` maps a template row id to `{ label?, time?, hidden? }`. `buildTimeline` applies overrides after custom events have shifted the rows: a pinned time replaces the computed time (so later rows are untouched, as decided), a label replaces the text, and hidden rows are left out and returned in `Timeline.removed` for the restore list. Dancing time is computed from the final dance-floor and last-call times. Custom-event placement and rejection still use the computed (unpinned) times, so pins never change whether a moment fits.

Link format: `ov=<rowId>~<HH:MM or empty>~<label or empty>` (repeatable) and `hide=<rowId>` (repeatable). Unknown ids, off-step times and labels longer than 80 characters are dropped individually. Overrides are parsed in both modes and included in couple links, so staff can tailor a timeline before sending it. Only the staff view renders edit controls. Venue access and vendor arrival keep their own control and are not editable rows.

*Alternative considered:* letting a retimed row shift everything after it. Rejected by the user in favor of predictable pins.

## Risks / Trade-offs

- [Couples treat the tool's output as a contract] → A short line on the page says it is a sample timeline and our team finalizes the day-of schedule.
- [Template wording or offsets differ from what staff actually use today] → Rows are data in one file, and tests pin the example timelines from the spec. Staff review the 5:00pm examples against the PDFs before launch.
- [New dependency (`@dnd-kit`)] → Small, widely used and tree-shakable. Only the client builder imports it, so other pages are unaffected.
- [URL edited by hand produces nonsense] → The parser validates every field on its own and falls back per field. Tests cover the bad-values scenario.
- [Times past midnight confuse sorting or formatting] → Use minutes from wedding-day midnight throughout, never Date objects, and test 12:00am and 1:00am.

## Migration Plan

Additive only: new routes, a new admin tile and possibly one dependency. To roll back, remove the admin tile and the two routes.

## Open Questions

- Exact friendly wording for the rehearsal placeholder and the "short dancing" warning. Copy can change without affecting behavior.
- Whether staff want the template's italic notes (bridal-suite apps, parent dances) to be editable later. Deferred.

### 8. PDF style and the view-only page

- The PDF follows the page's design language: cream page, centered logo, uppercase eyebrow, burgundy serif headings, pink "Your moment" bands, blue "Behind the scenes" tags. Serriff ships only as woff2, which react-pdf renders as blank glyphs (tested), and its web license may not cover PDFs, so the PDF uses the built-in Times family as the serif. Swap in licensed TTF/OTF files to use Serriff.
- `/dayof-itinerary/view` is a server component (`DayOfView`) that reads the same link values in couple mode, so it can't show staff-only rows and ships no editing code. It is noindex and not linked or in the sitemap. Its share link and PDF link both drop `access`.
- Line guide: on the builder, the view page and the PDF, a thin vertical line runs between the times and the labels, with a dot at each row (filled for moments, hollow for notes, burgundy with a pink ring for the couple's own, blue for behind the scenes). It starts at the first dot and stops at the last. The page styles live in `src/components/dayofTimelineStyles.ts`, shared by the builder and the view page.

### 9. Full staff customization

- New link values: `sev=HH:MM~minutes~all|staff~description` (staff events), `vis=rowId~all|staff`, `rn=key~note` (key is a row id or an event's position in the link, `ev3`/`sev0`, which is the id it gets when parsed), `len=minutes`, `notes`, `snotes`, `rtime`, `rnotes`.
- Privacy is enforced in two places: `parseDayOfParams(…, "couple")` drops staff-only events, staff notes, row notes and edits to staff-only rows, and `coupleChoices` strips the same before any couple link, view page or couple PDF is built. A couple row made staff-only becomes `hide=` in couple links, so its edits and note never leave the staff page.
- Staff-only events have no length: one with a length would move the couple's rows on the staff page but not in the couple's link. Staff pin a row's time instead.
- "Copy staff link" keeps everything (including venue access) for reopening on the staff page; it is the only link that carries staff-only content.
- The 7-hour default stays for couples; a staff-set length travels in the couple's link so both see the same day.

