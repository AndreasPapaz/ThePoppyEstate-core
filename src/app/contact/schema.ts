import { z } from "zod";
import { eventTypes } from "@/content/pricing";

export { eventTypes };

export const hearAboutUsOptions = [
  "Family/Friend",
  "Facebook",
  "Instagram",
  "TikTok",
  "YouTube",
  "Search Engine",
  "The Knot",
  "Here Comes the Guide",
  "Venue Report",
  "Wedding Wire",
  "ChatGPT",
] as const;

/** The venue is in Aurora, IL — "today" is judged on venue time. */
export const VENUE_TIME_ZONE = "America/Chicago";

/**
 * Letters from any language (incl. accents), plus the spaces, hyphens,
 * apostrophes and periods that show up in real names: "Mary-Jane",
 * "O'Brien", "José", "St. John", "Jr.". Must start with a letter.
 * Rejects digits, colons, slashes — anything a URL needs.
 */
export const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}'’ .-]*$/u;

/** NAME_PATTERN for an HTML `pattern` attribute (browsers use the `v` flag, so `-` is escaped). */
export const NAME_INPUT_PATTERN = "[\\p{L}\\p{M}][\\p{L}\\p{M}'’ .\\-]*";

/** Digits plus common phone punctuation; 7–15 digits total (E.164 max is 15). */
const PHONE_PATTERN = /^\+?[\d\s().-]+$/;

export const phoneSchema = z
  .string()
  .trim()
  .min(1, "Phone is required.")
  .regex(PHONE_PATTERN, "Enter a valid phone number.")
  .refine((v) => {
    const digits = v.replace(/\D/g, "").length;
    return digits >= 7 && digits <= 15;
  }, "Enter a valid phone number.");

/** Today's date (YYYY-MM-DD) in the venue's time zone. */
export function todayInVenueTimeZone(now = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: VENUE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

const personName = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .max(50, `${label} is too long.`)
    .regex(NAME_PATTERN, `${label} can only contain letters, spaces, hyphens and apostrophes.`);

/** Optional name; blank becomes undefined. */
const optionalName = (label: string) =>
  z
    .string()
    .trim()
    .max(50, `${label} is too long.`)
    .refine((v) => v === "" || NAME_PATTERN.test(v), `${label} can only contain letters, spaces, hyphens and apostrophes.`)
    .optional()
    .transform((v) => v || undefined);

export const inquirySchema = z
  .object({
    firstName: personName("Your name"),
    lastName: personName("Last name"),
    /** Required for weddings; not asked for other events. */
    fianceName: optionalName("Fiancé name"),
    fianceLastName: optionalName("Fiancé last name"),
    email: z.string().trim().email("Enter a valid email address.").max(254),
    phone: phoneSchema,
    eventType: z.enum(eventTypes, { message: "Please select the type of event." }),
    eventDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Event date is required.")
      .refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid event date.")
      .refine((v) => v >= todayInVenueTimeZone(), "Event date can't be in the past."),
    guestCount: z
      .string()
      .trim()
      .regex(/^\d+$/, "Number of guests is required.")
      .refine((v) => {
        const n = Number(v);
        return n >= 1 && n <= 1000;
      }, "Enter a number of guests between 1 and 1000."),
    promoCode: z
      .string()
      .trim()
      .max(30, "Promo code is too long.")
      .regex(/^[A-Za-z0-9-]*$/, "Promo code can only contain letters, numbers and hyphens.")
      .optional(),
    message: z
      .string()
      .trim()
      .min(1, "Message is required.")
      .max(5000, "Message is too long."),
    hearAboutUs: z.enum(hearAboutUsOptions, {
      message: "Please select how you heard about us.",
    }),
  })
  // Weddings need both fiancé names; other events don't ask for them, and any sent are dropped.
  .check((ctx) => {
    const data = ctx.value;
    if (data.eventType !== "Wedding") return;
    if (!data.fianceName) {
      ctx.issues.push({ code: "custom", message: "Fiancé name is required.", path: ["fianceName"], input: data.fianceName });
    }
    if (!data.fianceLastName) {
      ctx.issues.push({ code: "custom", message: "Fiancé last name is required.", path: ["fianceLastName"], input: data.fianceLastName });
    }
  })
  .transform((data) => (data.eventType === "Wedding" ? data : { ...data, fianceName: undefined, fianceLastName: undefined }));

export type InquiryInput = z.infer<typeof inquirySchema>;
