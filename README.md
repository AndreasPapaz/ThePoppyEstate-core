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

**Updating places.** Places, hours and the time-of-day rules are in
`src/content/tourDay.ts`. Each place has weekly `hours`, a `source`, and a
`lastVerified` date. Review every place at least quarterly. Check its hours and
address, update the entry, and bump `lastVerified`. Run `npm test` afterwards: it
checks every place's coordinates, hours format and categories. Places are
suggested in list order within a category, so move a favorite higher to suggest
it first.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
