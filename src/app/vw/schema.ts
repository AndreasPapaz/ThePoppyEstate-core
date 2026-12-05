import { z } from "zod";
import { NAME_PATTERN, todayInVenueTimeZone } from "@/app/contact/schema";

export const busOccasionOptions = [
  "Wedding",
  "Engagement or Proposal",
  "Bridal Shower or Bachelorette Party",
  "Baby Shower or Gender Reveal",
  "Birthday or Special Celebration",
  "Photography or Film",
  "Corporate or Brand Event",
  "Other",
] as const;

export const waitlistSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .max(100, "Full name is too long.")
    .regex(NAME_PATTERN, "Name can only contain letters, spaces, hyphens and apostrophes.")
    .refine((v) => v.split(/\s+/).length >= 2, "Please enter your first and last name."),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  eventDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Event date is required.")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid event date.")
    .refine((v) => v >= todayInVenueTimeZone(), "Event date can't be in the past."),
  occasion: z.enum(busOccasionOptions, {
    message: "Please choose what you'd like to rent the bus for.",
  }),
  details: z.string().trim().max(2000, "Please keep this under 2000 characters.").optional(),
});

export type WaitlistInput = z.infer<typeof waitlistSchema>;
