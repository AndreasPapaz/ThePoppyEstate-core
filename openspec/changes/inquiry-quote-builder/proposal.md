# Proposal

## Why

After someone submits an inquiry they get a one-line thank-you, and pricing waits for a manual follow-up. Staff then build each quote by hand from the price guide, which is slow and error-prone: the current sample quote's subtotal is off by $300. An instant, self-serve estimate turns the inquiry into a qualified lead with a branded PDF quote that both the couple and staff receive.

## What Changes

- The inquiry form (`/contact` and `/promo-inquire`) asks a new required **Event type** question: Wedding, Shower, Corporate, Celebration, or Other. The Event Name field is removed, YouTube is added to "How did you hear about us", and Number of Guests no longer changes when scrolled over.
- After a successful inquiry, the form is replaced straight away by an **instant quote builder**. It is pre-filled with the inquiry's date, guest count, names, email, and event type through a signed hand-off, so the couple doesn't retype anything. Event type, date, and guest count can be edited at the top of the builder.
- The quote builder prices from the published rate card (price guide, pages 9–10). Totals update live as options are chosen:
  - **Venue rental:** by season and day of week. Weekends around 14 holidays get the Saturday rate.
  - **Ceremony + Rehearsal:** $1,500. **Early access** (8 AM start): $1,000 flat.
  - **Bar package**, priced per guest, or **No bar** at $0.
  - **$3,500 bar minimum** for every event type, except No bar. The adjustment is shown in bold.
  - **10% alcohol tax** on alcohol charges.
- The totals show Subtotal, Alcohol Tax, and Total. Catering isn't priced; the PDF has a Catering row saying it is quoted separately by the caterer.
- The builder lists **what every rental includes** (from the info packet), to show the value of the rental.
- **Email me this quote** recomputes every price on the server, renders a PDF styled after the current sample quote (with a quote number and 7-day validity), and emails it to the couple, hello@thepoppyestate.com, and rachel@thepoppyestate.com.

## Capabilities

### New Capabilities
- `event-quote`: Builds a priced, non-binding event estimate from the venue's rate card. Covers venue rental and holiday rules, venue add-ons, bar packages (including No bar), the bar minimum, alcohol tax, editable event details, and the "What's included" amenities. Also covers delivering a PDF quote by email to the couple and the venue.
- `inquiry-form`: The public inquiry form: the fields it collects (including event type), how it validates them, who it notifies, and its hand-off to the quote builder after a successful submission.

### Modified Capabilities
<!-- None: no existing main spec covers the inquiry form or pricing (only tour-day-itinerary exists). -->

## Impact

- **Code:** `src/app/contact/{schema,actions}.ts`, `src/components/ContactView.tsx`; new pricing content (`src/content/pricing.ts`), pricing/holiday logic (`src/lib/quote/*`), a quote Server Action, a quote builder component, and a PDF template.
- **Dependencies:** adds a server-side PDF renderer (e.g. `@react-pdf/renderer`).
- **Email:** one more Resend send per saved quote, with a PDF attachment.
- **Environment:** a signing secret for the inquiry-to-quote hand-off (`QUOTE_SIGNING_SECRET`), which must be set in Vercel.
- **Operations:** published prices become a content file in the repo. Changing a rate means a code change and deploy until pricing moves to a CMS.
- **Out of scope:** discounts or promo pricing in the public calculator; bar add-ons, Your Own Beer, and a catering estimate (removed after review); storing quotes or a staff list of past quotes; checking date availability; catering pricing (the caterer quotes catering separately); deposits or payments.
