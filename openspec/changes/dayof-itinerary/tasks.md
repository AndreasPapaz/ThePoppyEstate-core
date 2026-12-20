# Tasks

## 1. Setup

- [x] 1.1 Read the Next.js 16 docs in `node_modules/next/dist/docs/` on `searchParams` in pages and client-side URL updates, and note anything that differs from the `/tour-day` approach in the PR description. Verify that the notes exist.
- [x] 1.2 Add `@dnd-kit/core` (and `@dnd-kit/sortable` only if used). Verify that `npm install` succeeds and `npm run build` still passes.

## 2. Timeline template and engine (`src/lib/dayof.ts`)

- [x] 2.1 Define the template rows as data (`id`, `label`, `offset`, `anchor`, `audience`, `kind`, `services?`, `eventTypes?`) for every couple and staff row in the spec, using ceremony-relative offsets and end-anchored rows for last call, bar closes, party over and TPE closes. Verify that `npx tsc --noEmit` passes.
- [x] 2.2 Implement time helpers for minutes past midnight, including values ≥ 1440 (reuse or extend `toMinutes`, `toHHMM` and `formatTime` from `src/lib/itinerary.ts`). Verify with unit tests that 1440 → "12:00am" and 1500 → "1:00am", and that the existing `itinerary.test.ts` still passes.
- [x] 2.3 Implement `buildTimeline` for template rows only: start and end anchors, the reception-only transform (drop the ceremony row, relabel cocktail hour, −30 on later offsets), the plated/buffet filter, the couple/staff audience filter, and dancing minutes. Verify with unit tests that pin the spec scenarios: plated 7h 5:00pm (full row list), buffet dinner rows, 4:00pm shift, 6h (dance floor 8:15pm, last call 10:30pm, end 11:00pm), reception-only 7h, the staff rows (6:45pm bar closes + salads pre-set, 7:45pm bar reopens, 11:45pm bar closes, 1:00am TPE closes), and no salad pre-set for buffet.
- [x] 2.4 Extend `buildTimeline` with custom events following design §2: notes, duration shifts up to and including the open dance floor, events during dancing, events before the start, events at or after last call, ties placed before template rows, the after-the-party rejection, the dancing < 0 rejection, and the < 90 warning. Verify with unit tests for each spec scenario: tea ceremony 7:05pm/20m (salads 7:25pm, entrees 7:35pm, dancing 8:35pm, 2h 55m), hora 9:30pm/15m (3h 0m), money dance note 8:05pm, first look 3:30pm, 12:30am rejected, the warning at 70 minutes, and the does-not-fit rejection.
- [x] 2.5 Implement `parseDayOfParams` (zod) and `buildDayOfUrl` per the URL table in design §3: per-field fallbacks, the start range 10:00–18:00 in 5-minute steps, `date` as a real calendar date, `names` trimmed to ≤ 60, `ev` limited to 8 with each validated on its own (description 1–60, time in 5-minute steps, duration 0 or 5–60 in 5-minute steps), and `access` parsed only when requested by staff mode. Verify with unit tests for the round-trip (parse → build → parse is equal), the bad-values scenario, `17:03` rejected, 10:00/18:00 accepted, `~` inside a description, a 9th `ev` dropped, and `access` omitted from couple URLs.

## 3. Couple page

- [x] 3.1 Create `src/components/DayOfBuilder.tsx` (client, `mode: "couple" | "staff"`) with the choice controls (event type, start time select, 6/7 hours, plated/buffet, rehearsal toggle, optional date and names), the timeline list (custom events marked as the couple's own, notes styled like the template's italic lines), the dancing-time line, warnings, the sample-timeline disclaimer, and the rehearsal section (the day before when a date is set). Verify in `npm run dev` that changing each control rebuilds the timeline and matches the spec's 5:00pm examples.
- [x] 3.2 Add custom events: an add form (description, time, optional duration), edit and remove controls, the 8-event limit with its message, and rejection messages shown inline. Verify in the browser with the tea ceremony, after-the-party and does-not-fit scenarios.
- [x] 3.3 Add drag and drop with `@dnd-kit`: drop slots between rows, the time set from the row below on drop, and pointer, touch and keyboard sensors. Verify in the browser that dropping between toast and salads gives 7:05pm with the same result as typing 7:05pm, and that a keyboard-only move works.
- [x] 3.4 Sync state to the URL with `history.replaceState` and add a copy-link button using `buildDayOfUrl`. Verify that reopening a copied link in a fresh browser shows the identical timeline, including custom events.
- [x] 3.5 Create `src/app/dayof-itinerary/page.tsx`: await `searchParams`, parse, and render `DayOfBuilder mode="couple"` in `BrandShell` with `getMetadata` and `robots: { index: false, follow: false }`. Leave `sitemap.ts` unchanged and add no links. Verify by `curl`-ing the page for the noindex meta tag, confirming no staff row labels are in the HTML, and running `grep -r "dayof-itinerary" src` to show only the new route and the admin files.
- [x] 3.6 Check accessibility and mobile: visible focus on all controls, labeled inputs, and a single column at 360px. Verify by tabbing through the page and taking a 360px viewport screenshot. Also open the page with `names=<script>alert(1)</script>` and confirm the text is escaped and no script runs.

## 4. Staff page

- [x] 4.1 Add staff mode to `DayOfBuilder`: behind-the-scenes rows with a distinct "Behind the scenes" style, the venue-access select (8:00am up to the start in 30-minute steps, default 12:00pm or the earliest time), and the "Paste a couple's link" field that re-parses and replaces the state. Verify in the browser that pasting a couple's link shows their timeline plus the staff rows, and that venue access defaults to 12:00pm for a 5:00pm start.
- [x] 4.2 Create `src/app/admin/dayof-itinerary/page.tsx` with `requireAdmin()`, `AdminHeader` and `DayOfBuilder mode="staff"`, and add a tile to the `tools` array in `src/app/admin/page.tsx`. Verify that a signed-out visit redirects to the admin login and that the tile appears and links correctly when signed in.

## 5. Integration

- [x] 5.1 Run `npm test`, `npm run lint` and `npm run build`. Verify that all three pass.
- [ ] 5.2 Have staff compare the generated 5:00pm plated and buffet timelines (couple and staff views) against `PLATED TIMELINE TEMPLATE.pdf` and `BUFFET TIMELINE TEMPLATE.pdf`. Verify by recording their sign-off or requested wording changes in the PR.

## 6. Fixed 7-hour events and PDF download

- [x] 6.1 Remove the event-length choice: fix every event at 7 hours in `src/lib/dayof.ts` (ignore `hours` in links, stop writing it), drop the 6/7 control, and label the timeline "Estimated 7-hour event". Update the unit tests to 7-hour scenarios, including `hours=6` being ignored. Verify that `npm test` passes and the page shows no length control.
- [x] 6.2 Add `src/lib/dayofPdf.tsx` (react-pdf, "Day of Schedule" layout per design §6) and the GET routes `src/app/dayof-itinerary/pdf/route.ts` (couple) and `src/app/admin/dayof-itinerary/pdf/route.ts` (staff, `requireAdmin`), with `X-Robots-Tag: noindex` and asset tracing for both in `next.config.ts`. Add a unit test that renders couple and staff PDFs and checks staff-only labels appear only in the staff one. Verify that `npm test` passes.
- [x] 6.3 Add a "Save as PDF" link to both pages built from the current query. Verify in the browser that the downloaded couple PDF matches the page for a reception-only buffet timeline with a custom event, that a signed-out request to the staff PDF redirects to login, and that `npm run build` passes.

## 7. Staff edit mode

- [x] 7.1 Add row overrides to `src/lib/dayof.ts` (`overrides` in choices, applied in `buildTimeline` after shifts, `removed` list, dancing time from final times) and the `ov`/`hide` link params. Verify with unit tests for each spec scenario (pin Cake cutting 7:30pm, rename, remove/restore, pinned dance floor 3h 0m, bad edits ignored, round-trip with overrides).
- [x] 7.2 Add the staff "Edit timeline" toggle to `DayOfBuilder`: per-row Edit (label and time), Reset, Remove, the removed-rows list with Restore, and "Reset all edits". Show no edit controls on the couple page. Verify in the browser that the edits apply, travel in the copied couple link and show on the couple page.

## 8. PDF style and view-only share link

- [x] 8.1 Restyle `src/lib/dayofPdf.tsx` in the site's design language (cream page, centered logo, eyebrow, burgundy serif headings via built-in Times standing in for Serriff, pink "Your moment" bands, blue "Behind the scenes" tags, butter warning, footer with page numbers). Verify by rendering couple and heavy staff PDFs and checking they fit (couple on one page) and `npm test` passes.
- [x] 8.2 Add the read-only `/dayof-itinerary/view` page (noindex, couple rows only, PDF link, no controls) and a "Copy view-only link" control next to "Save as PDF" on both builder pages. Verify in the browser that the copied link opens the same timeline with no edit controls or staff rows, and that `npm run build` passes.

## 9. Full staff customization

- [x] 9.1 Engine: staff events (`sev`, Everyone/Staff only, up to 3h, staff-only have no length), row visibility (`vis`) for every row including venue access and vendors, staff notes on rows and events (`rn`), event length (`len`), `shiftTimeline`, timeline/staff notes and rehearsal time/details, and `coupleChoices` so couple links never carry staff-only content. Tests in `src/lib/dayofStaff.test.ts`.
- [x] 9.2 Staff page: "Add an event" with visibility and note, row edit form with visibility and note, "Whole timeline" panel (length, shift, notes), rehearsal time/details, "Copy staff link". View page and PDFs render the new content; couple outputs drop staff-only content. Verified in the browser and in rendered PDFs.

## Workflow follow-up

- Archive the change after review and merge.
