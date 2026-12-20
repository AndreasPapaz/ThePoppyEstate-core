import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/** The venue's time zone: tour times in links are local to Aurora, IL. */
export const VENUE_TIME_ZONE = "America/Chicago";

/** How old a signed webhook may be before it's treated as a replay. */
export const SIGNATURE_TOLERANCE_SECONDS = 3 * 60;

/**
 * Check a `Calendly-Webhook-Signature` header ("t=<unix seconds>,v1=<hex HMAC-SHA256>").
 * The signed message is `${t}.${rawBody}`, keyed with the subscription's signing key.
 */
export function verifyCalendlySignature(
  header: string | null,
  rawBody: string,
  signingKey: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!header || !signingKey) return false;
  const parts = new Map(
    header.split(",").map((part) => {
      const i = part.indexOf("=");
      return [part.slice(0, i).trim(), part.slice(i + 1).trim()] as const;
    }),
  );
  const t = parts.get("t");
  const v1 = parts.get("v1");
  if (!t || !v1 || !/^\d+$/.test(t) || !/^[0-9a-f]+$/i.test(v1)) return false;
  if (Math.abs(nowSeconds - Number(t)) > SIGNATURE_TOLERANCE_SECONDS) return false;

  const expected = createHmac("sha256", signingKey).update(`${t}.${rawBody}`).digest();
  const given = Buffer.from(v1, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const inviteeCreatedSchema = z.object({
  event: z.literal("invitee.created"),
  payload: z.object({
    uri: z.string(),
    email: z.email(),
    name: z.string(),
    old_invitee: z.string().nullish(),
    // Optional extras: a bad shape here shouldn't drop the booking.
    text_reminder_number: z.string().nullish().catch(null),
    questions_and_answers: z
      .array(z.object({ question: z.string(), answer: z.string().nullish() }))
      .nullish()
      .catch(null),
    scheduled_event: z.object({
      start_time: z.iso.datetime({ offset: true }),
      event_type: z.string(),
    }),
  }),
});

export type TourBooking = {
  /** Unique per booking, so a retried webhook doesn't email twice. */
  inviteeUri: string;
  email: string;
  name: string;
  eventTypeUri: string;
  /** From a booking question about phone, else the text-reminder number; "" if neither. */
  phone: string;
  /** True when this booking replaces an earlier one (a reschedule). */
  rescheduled: boolean;
  /** Tour start in venue time: "HH:MM" and "YYYY-MM-DD". */
  time: string;
  date: string;
};

/** Convert a UTC instant to the venue's local date and 24-hour time. */
export function toVenueLocal(instant: string): { date: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: VENUE_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(instant))
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/**
 * Read an `invitee.created` webhook body. Returns null for any other event,
 * or for a body that isn't the shape we expect.
 */
export function parseTourBooking(body: unknown): TourBooking | null {
  const parsed = inviteeCreatedSchema.safeParse(body);
  if (!parsed.success) return null;
  const { payload } = parsed.data;
  return {
    inviteeUri: payload.uri,
    email: payload.email,
    name: payload.name.trim(),
    eventTypeUri: payload.scheduled_event.event_type,
    rescheduled: Boolean(payload.old_invitee),
    phone: (
      payload.questions_and_answers?.find((qa) => /phone/i.test(qa.question) && qa.answer?.trim())?.answer ??
      payload.text_reminder_number ??
      ""
    ).trim(),
    ...toVenueLocal(payload.scheduled_event.start_time),
  };
}
