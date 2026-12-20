import { Resend } from "resend";
import { parseTourBooking, verifyCalendlySignature, type TourBooking } from "@/lib/calendly";
import { escapeHtml, FROM_EMAIL, sendEmail } from "@/lib/email";
import { buildTourDayUrl, formatTime, parseTourParams } from "@/lib/itinerary";
import { siteConfig } from "@/lib/metadata";
import { appendTourToSheet } from "@/lib/tourSheet";

/**
 * Calendly `invitee.created` webhook: emails the couple a link to their
 * personalized /tour-day itinerary, then logs the booking to the tour bookings
 * Google Sheet. Setup steps are in the README.
 */
export async function POST(request: Request): Promise<Response> {
  const signingKey = process.env.CALENDLY_WEBHOOK_SIGNING_KEY;
  if (!signingKey) {
    console.error("Calendly webhook: CALENDLY_WEBHOOK_SIGNING_KEY is not set");
    return new Response("Not configured", { status: 503 });
  }

  const rawBody = await request.text();
  if (!verifyCalendlySignature(request.headers.get("calendly-webhook-signature"), rawBody, signingKey)) {
    return new Response("Invalid signature", { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  // Anything other than a new booking (e.g. invitee.canceled) is acknowledged and ignored.
  const booking = parseTourBooking(body);
  if (!booking) return new Response(null, { status: 204 });

  const tourEventType = process.env.CALENDLY_TOUR_EVENT_TYPE_URI?.trim();
  if (tourEventType && !tourEventType.startsWith("https://api.calendly.com/event_types/")) {
    // A booking-page link (calendly.com/…) never matches, so every booking would be skipped.
    console.error(
      `Calendly webhook: CALENDLY_TOUR_EVENT_TYPE_URI must be an API URI like https://api.calendly.com/event_types/<uuid>, not "${tourEventType}". See the README.`,
    );
  }
  if (tourEventType && booking.eventTypeUri !== tourEventType) {
    console.info(`Calendly webhook: skipped, event type ${booking.eventTypeUri} is not the tour (${tourEventType})`);
    return new Response(null, { status: 204 });
  }

  const tour = parseTourParams({ time: booking.time, date: booking.date, names: booking.name });
  const link = buildTourDayUrl(siteConfig.url, { time: tour.time, date: tour.date?.iso, names: tour.names });
  const when = [tour.date?.label, `at ${formatTime(tour.minutes)}`].filter(Boolean).join(" ");

  try {
    await sendEmail(
      new Resend(process.env.RESEND_API_KEY),
      {
        from: FROM_EMAIL,
        to: booking.email,
        replyTo: FROM_EMAIL,
        subject: booking.rescheduled ? "Your updated tour day at The Poppy Estate" : "Your tour day at The Poppy Estate",
        html: itineraryEmailHtml(booking, link, when),
      },
      // Calendly retries failed deliveries; this stops a retry from emailing twice.
      { idempotencyKey: `calendly-tour/${booking.inviteeUri}` },
    );
  } catch (error) {
    console.error("Calendly webhook: failed to send itinerary email:", error);
    // A 5xx makes Calendly retry later.
    return new Response("Email failed", { status: 502 });
  }

  console.info(`Calendly webhook: sent itinerary email for ${booking.inviteeUri}: ${link}`);

  try {
    const logged = await appendTourToSheet({
      bookedAt: new Date().toISOString(),
      name: booking.name,
      email: booking.email,
      phone: booking.phone,
      tourDate: booking.date,
      tourTime: formatTime(tour.minutes),
      itineraryLink: link,
      rescheduled: booking.rescheduled,
      inviteeUri: booking.inviteeUri,
    });
    if (!logged) console.warn("Calendly webhook: TOUR_SHEET_URL or TOUR_SHEET_SECRET is not set; booking not logged");
  } catch (error) {
    console.error("Calendly webhook: failed to log booking to the tour sheet:", error);
    // Calendly retries; the email's idempotency key and the sheet's invitee-URI check stop duplicates.
    return new Response("Sheet failed", { status: 502 });
  }

  return new Response(null, { status: 204 });
}

function itineraryEmailHtml(booking: TourBooking, link: string, when: string): string {
  const firstName = escapeHtml(booking.name.split(/\s+/)[0] ?? "");
  const safeLink = escapeHtml(link);
  const intro = booking.rescheduled ? "Your tour has moved, so here's your updated itinerary" : "We can't wait to welcome you";
  return `
    <p>Hi ${firstName || "there"}!</p>
    <p>${intro} for your tour of The Poppy Estate on ${escapeHtml(when)}.</p>
    <p>We put together a little itinerary so you can make a day of it in Aurora: coffee, the tour, and a few of our favorite local spots.</p>
    <p><a href="${safeLink}">See your tour day itinerary</a></p>
    <p>See you soon,<br />The Poppy Estate</p>
  `;
}
