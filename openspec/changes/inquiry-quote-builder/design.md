# Design

## Context

- The inquiry flow is `ContactView.tsx` (client, `useActionState`), the `submitInquiry` Server Action (`src/app/contact/actions.ts`), and a zod schema (`schema.ts`). It is used by `/contact` and `/promo-inquire`. On success the form is replaced by a one-line thank-you.
- Email goes through Resend (`src/lib/email.ts`: `sendEmail`, `escapeFields`, `FROM_EMAIL`, `VENUE_RECIPIENTS` = hello@ + rachel@).
- Bot protection already exists (`src/lib/bot-protection.ts` + `FormBotFields`): a honeypot, a 3-second time trap, and silent success.
- The codebase already has a pattern for HMAC-signed tokens with no database (`src/lib/admin-auth.ts`). There is no database, and the Sanity CMS is still static.
- There is a vitest suite (`npm test`). The sample quote and price guide pages 9–10 are the visual and pricing references (see proposal.md).

## Goals / Non-Goals

**Goals:**
- One pure pricing function shared by the browser (live totals) and the server (authoritative reprice), so the two can never disagree.
- Every pricing rule in the specs is covered by a unit test, including holiday dates computed for several years.
- No new infrastructure beyond one PDF library and one secret.

**Non-Goals:**
- Persisting quotes, quote lookup by number, or a staff dashboard.
- Rate limiting that needs storage (see Risks).
- Editing prices without a deploy.

## Decisions

### 1. Pricing as data + a pure engine
- `src/content/pricing.ts` holds the rate card as typed data: the season month ranges, the rental table, the venue add-ons, the bar packages (including No bar at $0), the $3,500 bar minimum and the packages exempt from it (No bar), the tax rate, the 7-day validity, and the "What's included" amenities from the info packet.
- `src/lib/quote/pricing.ts` exports `priceQuote(event, selections): Quote`. It returns line items (the minimum adjustment flagged for bold display), subtotal, alcohol tax, total, and notes such as a holiday-weekend rate. It is deterministic and has no I/O. Money is handled as integer whole dollars. Tax is rounded half-up to whole dollars (10% of a whole-dollar base is at most one decimal place).
- `validateSelections` (a bar choice is required) and `validateEvent` (event type, a date today or later, 1–1000 guests) are separate from pricing. The server rejects invalid input; the UI shows the error and disables saving.
- **Alternative considered:** pricing in Sanity. It is deferred because Sanity isn't wired up yet, and the data shape here is designed to move there later unchanged.

### 2. Holiday calendar computed, not listed
`src/lib/quote/holidays.ts` computes the 14 holidays for any year:
- **Fixed dates:** New Year's Day, Juneteenth, July 4, Halloween, Veterans Day, Christmas.
- **Nth weekday of a month:** MLK Day, Presidents Day, Columbus/Indigenous Peoples' Day, Labor Day, Thanksgiving, Mother's Day.
- **Last Monday of May:** Memorial Day.
- **Easter:** the anonymous Gregorian (Meeus/Jones/Butcher) algorithm.

`holidayWeekendFor(holiday)` maps each holiday to a Friday–Sunday by the spec rules: Monday holidays get the weekend before, Thanksgiving the weekend after, Sunday holidays their own weekend, and fixed dates the weekend containing or nearest them. `isHolidayWeekend(date)` checks the event year plus its neighbors, so New Year's Day on a Tuesday still claims the previous December's weekend. Dates are plain `YYYY-MM-DD` and weekdays come from `Date.UTC`, so no time zone handling is needed.

**Alternative considered:** a hard-coded list of dates. It was rejected because it goes stale every year.

### 3. Signed inquiry hand-off
- `submitInquiry` returns `{ status: "success", quoteToken }` on a real (non-bot) success. The token is `base64url(JSON payload) + "." + HMAC-SHA256(QUOTE_SIGNING_SECRET, payload)`. The payload is `{ firstName, lastName, fianceName?, fianceLastName?, email, phone, eventType, eventDate, guestCount, iat }` and the token expires after 24 hours. Bot-discarded submissions return success with no token, and the UI then shows only the thank-you.
- The token is kept in client state, not in the URL, so it never leaks into logs or browser history. Reloading the page loses it, which is acceptable.
- **Alternative considered:** passing details as query params. It was rejected because it would put personal details in URLs.
- **Revised after review:** event type, date, and guest count are editable in the builder, so they are submitted as ordinary fields and validated on the server. The hand-off still proves a real inquiry came first and carries the contact details; the venue email shows what the inquiry originally said when they differ.
- `src/lib/quote/handoff.ts` contains pure `signHandoff` / `verifyHandoff` functions with injected `now` for tests, mirroring `admin-auth.ts`. If `QUOTE_SIGNING_SECRET` is missing, the inquiry still works and the quote builder is simply not offered.

### 4. Quote builder UI
- `src/components/QuoteBuilder.tsx` (client) replaces the form in `ContactView` as soon as an inquiry succeeds, opening with a short thank-you line, and scrolls itself into view below the fixed header. It receives the inquiry details and the token.
- **Sections:** an editable summary line ("Wedding · Saturday, June 12, 2027 · 150 guests" with Edit); Venue (the auto-priced rental with a holiday-weekend note when it applies, plus checkboxes for Ceremony + Rehearsal and Early Access); Bar (a radio group of the three packages and No bar); a sticky Totals panel with the bold minimum adjustment; and "What's included with your rental", plus the planning-team highlight for weddings.
- `priceQuote` runs on every change for live totals. Styling follows the sample quote and the site palette.
- The **Email me this quote** button calls the Server Action `saveQuote(formData)` with the token, the selections, and the bot fields. It reuses `FormBotFields` with `formName="quote"`.

### 5. Save → PDF → email
- **`saveQuote`:** run bot checks, call `verifyHandoff`, validate the selections with zod and `validateSelections`, then call `priceQuote` on the server. It generates a quote number `PE-<eventYYMMDD>-<4 random base32 chars>` and sets `issuedOn` to today in America/Chicago and `validThrough` to issued + 7 days.
- **PDF:** `@react-pdf/renderer` (`renderToBuffer`) with `src/lib/quote/QuotePdf.tsx` as the template, which mirrors the sample quote's layout. Constraints: react-pdf needs TTF/OTF fonts and PNG/JPG images. DM Sans (`src/fonts/dm-sans.ttf`) is used, Serriff is woff2 only so the headings fall back to a TTF serif (Serriff could be added as a TTF later), and the logo uses `public/poppyicon.png`. The route runs on the Node.js runtime.
- **Emails:** two `sendEmail` calls with `attachments: [{ filename: "Poppy-Estate-Quote-<num>.pdf", content: pdfBuffer }]`. One goes to the visitor (a short thank-you), the other to `VENUE_RECIPIENTS` with the contact details, key numbers, and the quote number in the subject. All user strings go through `escapeFields`.
- **Alternative considered:** generating the PDF in the browser. It was rejected because the server must own the numbers, and the PDF must also reach the venue.

### 6. Event type on the inquiry
`eventType: z.enum(["Wedding","Shower","Corporate","Celebration","Other"])` is added to `inquirySchema`. It is a required select placed after the name fields and appears in both inquiry emails. The PDF heading is "WEDDING QUOTE" only when it is Wedding. The bar minimum applies to every event type.

### 7. Inquiry form tweaks
The Event Name field is removed from the form, the schema, and both inquiry emails. "YouTube" joins the hear-about-us options. Number of Guests is a numeric text field (`inputMode="numeric"`) rather than `type="number"`, so scrolling over it can't change the value; the server still enforces 1–1000.

## Risks / Trade-offs

- [Prices drift from the printed guide] → Pricing lives in one content file. Unit tests pin the guide's numbers, so a change is deliberate, and the README documents how to update it.
- [No stored quotes or per-token limit, so a valid token can send multiple quote emails] → Tokens expire in 24 hours, can only be obtained by passing the inquiry's bot checks, and the quote form has its own bot checks. Add Vercel KV rate limiting later if abuse appears.
- [react-pdf on Vercel: bundle size and fonts] → Use only on the server in the Server Action and test with `npm run build`. Fonts are registered from local TTF files, not fetched at runtime.
- [Holiday edge cases, e.g. New Year's on Tuesday maps to the previous December's weekend] → Neighbor-year lookup, with unit tests for 2026–2030.
- [Public pricing visible to competitors] → This is accepted: the builder is shown only after an inquiry.
- [Losing the token on reload] → Acceptable for v1. The thank-you copy says the visitor can also reply to the confirmation email for a quote.

## Migration Plan

This is additive. Set `QUOTE_SIGNING_SECRET` (32+ random characters) in `.env.local` and in Vercel before deploying. Without it the quote builder stays hidden and inquiries work exactly as before. To roll back, remove the quote builder; the `eventType` field can stay.

## Open Questions

- Final wording of the PDF's terms line and the email copy. Placeholder copy is fine until staff review it.
