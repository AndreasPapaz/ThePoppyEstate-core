This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Tour-day itinerary links

Couples who book a venue tour can get a personalized "make a day of it" itinerary
(coffee before, the tour, a drink or meal after, and an attraction they pick)
with a map of every stop. It lives at `/tour-day` and is not indexed or in the sitemap.

**Creating a link (staff page).** Go to `/admin/tour-day` (e.g.
`https://www.thepoppyestate.com/admin/tour-day`) and sign in with the staff password.
Enter the couple's names, tour date and time, then use **Copy link** or **Copy email
message** and paste it into the tour confirmation email. **Preview** opens the
couple's page. Sign-in lasts 7 days.

Setup: set `TOUR_ADMIN_PASSWORD` and `TOUR_ADMIN_SESSION_SECRET` (32+ random
characters, e.g. `openssl rand -base64 32`) in `.env.local` and in the hosting
environment's variables (Vercel → Project → Settings → Environment Variables).
Changing either one signs everyone out.

**Building a link by hand.** The admin page builds links like this one:

```
https://www.thepoppyestate.com/tour-day?time=11:00&date=2027-03-14&names=Sam%20%26%20Alex
```

| Parameter | Required | Format | Notes |
|---|---|---|---|
| `time` | yes | 24-hour `HH:MM`, 09:00–19:00 | Tour start, venue time. Missing/invalid shows an 11:00 AM example. |
| `date` | no | `YYYY-MM-DD` | Used to skip places closed that day and shown as a heading. |
| `names` | no | text, up to 60 characters | Heading becomes "Congratulations {names}!" (otherwise "Make a Day of It in Aurora"). Write `&` as `%26` and spaces as `%20`. |

The tour time and date are fixed by the link; couples can't change them on the page. They can pick
the closing attraction (shopping, park, casino or theater) when more than one is open then.

**Automatic email from Calendly.** When someone books a tour in Calendly, Calendly calls
`/api/calendly/webhook`, which emails the invitee their `/tour-day` link through Resend. The time is
converted to Aurora time, and the invitee's name from Calendly is used as `names`. If they reschedule,
they get an updated link. Each booking is also logged to a Google Sheet (setup in
`docs/tour-bookings-google-sheet.md`). Setup (needs a Calendly Standard plan or higher):

1. In Calendly, go to **Integrations → API & Webhooks** and create a personal access token.
2. Generate a signing key with `openssl rand -hex 32`.
3. Find your organization URI: `curl -H "Authorization: Bearer $TOKEN" https://api.calendly.com/users/me`
   (`resource.current_organization`). To limit the email to the tour, also find the tour event
   type's `uri` with `curl -H "Authorization: Bearer $TOKEN" "https://api.calendly.com/event_types?organization=$ORG"`.
4. Create the webhook subscription:
   ```bash
   curl -X POST https://api.calendly.com/webhook_subscriptions \
     -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
     -d '{"url":"https://www.thepoppyestate.com/api/calendly/webhook","events":["invitee.created"],"organization":"'$ORG'","scope":"organization","signing_key":"'$SIGNING_KEY'"}'
   ```
5. In Vercel, set `CALENDLY_WEBHOOK_SIGNING_KEY` and, recommended, `CALENDLY_TOUR_EVENT_TYPE_URI`,
   then redeploy. Without the event type, **every** Calendly booking gets an itinerary email.

**Updating places.** Places, hours and the time-of-day rules are in
`src/content/tourDay.ts`. Each place has weekly `hours`, a `source`, and a
`lastVerified` date. Review every place at least quarterly. Check its hours and
address, update the entry, and bump `lastVerified`. Run `npm test` afterwards: it
checks every place's coordinates, hours format and categories. Places are
suggested in list order within a category, so move a favorite higher to suggest
it first.

**Seasonal places.** A place with a `season` (yearly `"MM-DD"` range) is only
suggested for tour dates inside it, never for links without a date. `dateHours`
overrides the weekly hours on specific dates, e.g. holidays. The Christkindlmarket
(Nov 20 – Dec 24) is the default last stop on market days. Before each season,
update its `season` and `dateHours` from enjoyaurora.com/christkindlmarket.

## Instant quotes

After someone submits the inquiry form (`/contact` or `/promo-inquire`), the form is replaced straight away by the quote builder, opening with a short thank-you line. It is pre-filled with the inquiry's event type, date and guest count, which the visitor can edit at the top. They pick venue add-ons and a bar package (or No bar), and totals update as they choose. Below the quote, "What's included with your rental" lists the amenities every rental comes with.

**Email me this quote** reprices everything on the server, then emails a PDF quote to the visitor and to hello@ and rachel@thepoppyestate.com. The venue copy has reply-to set to the visitor. Quotes aren't stored anywhere: the emailed PDF is the record.

### Setup

Set `QUOTE_SIGNING_SECRET` (32+ random characters, e.g. `openssl rand -base64 32`) in `.env.local` and in Vercel (Production and Preview). It signs the inquiry details passed to the quote builder, so a quote can only be emailed after a real inquiry, and only to the address on that inquiry. Without it, inquiries work as before and no quote is offered. Changing it invalidates quote links less than 24 hours old.

### Updating prices

All prices live in `src/content/pricing.ts`, which is taken from pages 9–10 of the Venue Pricing info packet:
- venue rental by season and day
- Ceremony + Rehearsal and Early Access
- bar packages, including No bar
- the $3,500 bar minimum (every event type except No bar)
- the alcohol tax rate
- how long a quote is valid
- the "What's included" amenities and the wedding planning-team blurb

To change a price, edit that file. Then update the matching number in `src/content/pricing.test.ts` and run `npm test`. The test pins every published number, so a price can't change by accident.

The pricing rules themselves are in `src/lib/quote/pricing.ts`; holiday weekends are in `src/lib/quote/holidays.ts`. Every Friday–Sunday around 9 holidays (New Year's Day, MLK Day, Easter, Mother's Day, Independence Day, Labor Day, Halloween, Thanksgiving, Christmas), and each of those holidays when it falls on a weekday, is charged the Saturday rate plus a $2,500 holiday fee (weddings only) (`HOLIDAY_FEE` in `src/content/pricing.ts`). Their dates are computed for every year, so nothing needs updating annually.

The PDF layout is `src/lib/quote/QuotePdf.tsx`; its fonts and logo are in `src/lib/quote/assets/`. Wording such as the terms line, the bar minimum note and the catering line is in `quoteCopy` in `src/content/pricing.ts`.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
