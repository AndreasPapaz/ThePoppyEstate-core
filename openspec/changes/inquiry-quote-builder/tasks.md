# Tasks

## 1. Rate card and pricing engine

- [x] 1.1 Create `src/content/pricing.ts` with the typed rate card from price guide pp. 9–10 (seasons, rental table, Ceremony + Rehearsal, Early Access flat, bar packages, bar add-ons with `allowedWith`, Your Own Beer, wedding bar minimum, 10% alcohol tax, 7-day validity); verify with a unit test pinning every published number
- [x] 1.2 Create `src/lib/quote/holidays.ts` (14 holidays incl. Easter via Meeus/Jones/Butcher, `holidayWeekendFor`, `isHolidayWeekend` with neighbor-year lookup); verify with `src/lib/quote/holidays.test.ts` covering every holiday-calendar spec scenario plus 2026–2030 Easter/Thanksgiving dates
- [x] 1.3 Create `src/lib/quote/pricing.ts` with `venueRentalFor(date)` (season × weekday, holiday weekend → Saturday rate); verify with tests for the busy-Saturday, off-season-weekday, season-boundary, and Memorial Day scenarios
- [x] 1.4 Add `validateSelections` (package required, add-on allowed-with rules, Your Own Beer non-negative integer, catering 0–1,000,000 whole dollars) and `dropDisallowedAddOns`; verify with tests for the "not allowed with Non-alcoholic", "package change drops invalid add-ons", and "server rejects invalid combinations" scenarios
- [x] 1.5 Implement `priceQuote(event, selections)` returning line items, Your Own Beer 24-minimum note, wedding-only bar minimum adjustment, alcohol tax (alcohol charges only), subtotal, total, catering estimate, and estimated event total; verify with tests for every bar-minimum, alcohol-tax, catering, and worked-example scenario (Subtotal $16,350 / tax $660 / Total $17,010 / event total $29,010)

## 2. Inquiry form: event type and signed hand-off

- [x] 2.1 Add required `eventType` enum (Wedding, Shower, Corporate, Celebration, Other) to `inquirySchema` with message "Please select the type of event."; verify with new cases in `src/app/contact/schema.test.ts` (missing, unknown "Gala", each valid value)
- [x] 2.2 Add an Event type select to `ContactView.tsx` (after the name fields, shown on `/contact` and `/promo-inquire`) and include "Event Type" in the venue and guest emails in `actions.ts`; verify by submitting the form in dev with Resend disabled/mocked and checking the rendered email HTML includes the event type
- [x] 2.3 Create `src/lib/quote/handoff.ts` with `signHandoff` / `verifyHandoff` (HMAC-SHA256 over base64url JSON, `timingSafeEqual`, 24-hour expiry, injected `now`, `QUOTE_SIGNING_SECRET` ≥ 32 chars); verify with `handoff.test.ts` covering valid, tampered guest count/date, expired, malformed, and missing-secret cases
- [x] 2.4 Return `quoteToken` from `submitInquiry` on real (non-bot) success only, omitting it when the secret is missing; verify with a unit test of the action's success path and a bot-discard path returning no token

## 3. Quote builder UI

- [x] 3.1 Create `src/components/QuoteBuilder.tsx` showing read-only event details and the Venue section (auto rental with holiday-weekend note, Ceremony + Rehearsal and Early Access checkboxes); verify in the browser that a June 12, 2027 Wedding shows $8,250 and the checkboxes add $1,500 / $1,000 live
- [x] 3.2 Add the Bar section (package radio group, add-on checkboxes disabled with reason per package, invalid add-ons dropped on package change, Your Own Beer quantity with minimum note); verify in the browser by switching packages and confirming disabled/removed add-ons match the spec table
- [x] 3.3 Add the Catering input (labelled as a separate estimate from the caterer) and the Totals panel (Subtotal, Alcohol tax, Total, catering line, Estimated event total) driven by `priceQuote`; verify the worked example in the browser shows $16,350 / $660 / $17,010 / $29,010
- [x] 3.4 Render `QuoteBuilder` under the thank-you message in `ContactView` when a `quoteToken` is present ("Get your instant quote" action), and only the thank-you otherwise; verify in dev with and without `QUOTE_SIGNING_SECRET` set
- [x] 3.5 Check layout at 375px and desktop widths (no horizontal overflow, Totals readable on mobile); verify with Playwright screenshots in the scratchpad

## 4. PDF quote

- [x] 4.1 Install `@react-pdf/renderer` and confirm a clean `npm install` (no ERESOLVE, as Vercel runs it) in a temp copy; verify `npm ls @react-pdf/renderer` succeeds
- [x] 4.2 Create `src/lib/quote/QuotePdf.tsx` mirroring the sample quote (logo from `public/poppyicon.png`, DM Sans TTF, WEDDING QUOTE / EVENT QUOTE heading with date and guests, line items, totals, catering note, quote number, issued date, "Valid through" date, estimate/terms line); verify by rendering the worked example to a PDF in the scratchpad and viewing it
- [x] 4.3 Add `generateQuoteNumber` (`PE-<YYMMDD>-<4 base32>`) and `quoteDates(now)` (issued today in America/Chicago, valid through +7 days); verify with unit tests (Dec 11, 2026 → valid through Dec 18, 2026; number format regex)

## 5. Save and email

- [x] 5.1 Create the `saveQuote` Server Action: bot checks via `FormBotFields`/`bot-protection` (`formName="quote"`), `verifyHandoff`, zod + `validateSelections`, server-side `priceQuote` ignoring any client amounts; verify with unit tests for tampered token, invalid combination, bot honeypot (silent success, no send), and a client-supplied total being ignored (Resend mocked)
- [x] 5.2 Render the PDF and send two emails via `sendEmail` with the PDF attached: the visitor's copy, and the venue copy to `VENUE_RECIPIENTS` with name, email, phone, event type, date, guests, quote number and Total (all user strings escaped); verify with a mocked Resend asserting recipients, subject, and attachment
- [x] 5.3 Wire "Email me this quote" in `QuoteBuilder` with `useActionState` pending/success ("Your quote is on its way to <email>") and error states (try again or email hello@thepoppyestate.com); verify in the browser with Resend mocked for both success and failure

## 6. Docs, config and verification

- [x] 6.1 Document `QUOTE_SIGNING_SECRET` in `.env.local.example`, and add a README section on the quote builder and how to update `src/content/pricing.ts`; verify the files contain the new entries
- [x] 6.2 Run `npm test`, `npx tsc --noEmit`, `npx eslint . --ignore-pattern '.claude/**'`, and `npm run build`; verify all pass with the quote action on the Node.js runtime
- [x] 6.3 End-to-end check in dev: submit a Wedding inquiry, build the worked-example quote, save it with Resend pointed at a test address (or mocked), and open the attached PDF; verify figures match the spec's worked example

## 7. Revisions after review

- [x] 7.1 Inquiry form: Event Name removed (first made optional, then dropped after review), YouTube option, Number of Guests as a numeric text field that ignores the scroll wheel; verified by schema tests and in the browser (scrolling over the field leaves 150 unchanged)
- [x] 7.2 Go straight to the quote builder after a successful inquiry, with the thank-you line inside it and scroll offset for the fixed header; verified in the browser at 1280px and 375px
- [x] 7.3 Editable event type, date, and guest count at the top of the builder, validated in the browser and on the server, with the venue email noting the original inquiry details when changed; verified by action tests and in the browser (Shower, Tuesday December 11, 2029, 40 guests → $9,600)
- [x] 7.4 $3,500 bar minimum for every event type, bold "Added to meet the $3,500 bar minimum" adjustment, and a No bar ($0, no minimum) option; verified by pricing tests (150 guests Non-alcoholic → $1,250 adjustment) and in the browser and PDF
- [x] 7.5 Remove bar add-ons, Your Own Beer, and the catering estimate from the rate card, engine, builder, PDF, and emails; verified by tests and in the browser
- [x] 7.6 Show "What's included with your rental" (info packet page 7) and the planning-team highlight for weddings; verified in the browser
- [x] 7.7 Update the change's proposal, specs, design, and tasks to match; verified with `openspec validate inquiry-quote-builder --strict`

## Workflow follow-up

- Set `QUOTE_SIGNING_SECRET` in Vercel (Production and Preview) before deploying.
- Have staff review the PDF terms line and email copy.
- Archive this change once deployed and verified.
