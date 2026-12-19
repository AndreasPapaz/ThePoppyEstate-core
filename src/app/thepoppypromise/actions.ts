"use server";

import { Resend } from "resend";
import { z } from "zod";
import { logBotSignal, readFormName, readHoneypotValue, readTimeTrap } from "@/lib/bot-protection";
import { escapeHtml, FROM_EMAIL, sendEmail, VENUE_RECIPIENTS } from "@/lib/email";
import { getRequestContext } from "@/lib/request-context";

type Field = "name" | "partnerName" | "email" | "story";

export type PromiseApplicationState =
  | { status: "idle" }
  | { status: "error"; message?: string; fieldErrors?: Partial<Record<Field, string>> }
  | { status: "success" };

const applicationSchema = z.object({
  name: z.string().trim().min(1, "Your full name is required.").max(100, "Keep your name under 100 characters."),
  partnerName: z.string().trim().min(1, "Your partner’s full name is required.").max(100, "Keep the name under 100 characters."),
  email: z.string().trim().email("Enter a valid email address.").max(254, "Enter a valid email address."),
  story: z.string().trim().min(1, "Please share a little of your story.").max(5000, "Keep your story under 5,000 characters."),
});

const paragraphs = (text: string) => escapeHtml(text).replace(/\n/g, "<br />");

/** Emails a Poppy Promise application to the venue, and a confirmation to the applicant. */
export async function submitPromiseApplication(_prev: PromiseApplicationState, formData: FormData): Promise<PromiseApplicationState> {
  const honeypotValue = readHoneypotValue(formData);
  const timeTrap = readTimeTrap(formData);
  if (honeypotValue || timeTrap) {
    const ctx = await getRequestContext();
    const formName = readFormName(formData);
    if (honeypotValue) logBotSignal({ kind: "honeypot", value: honeypotValue }, formName, ctx);
    if (timeTrap) logBotSignal({ kind: "timetrap", elapsedMs: timeTrap.elapsedMs }, formName, ctx);
    return { status: "success" };
  }

  const field = (name: Field) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };
  const parsed = applicationSchema.safeParse({ name: field("name"), partnerName: field("partnerName"), email: field("email"), story: field("story") });
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      fieldErrors: { name: errors.name?.[0], partnerName: errors.partnerName?.[0], email: errors.email?.[0], story: errors.story?.[0] },
    };
  }
  const { name, partnerName, email, story } = parsed.data;

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    // Venue first, so an application is never lost if the confirmation fails.
    await sendEmail(resend, {
      from: FROM_EMAIL,
      to: VENUE_RECIPIENTS,
      replyTo: email,
      subject: `Poppy Promise application from ${name} & ${partnerName}`,
      html: `<h2>New Poppy Promise application</h2>
<p><strong>Name:</strong> ${escapeHtml(name)}</p>
<p><strong>Partner’s name:</strong> ${escapeHtml(partnerName)}</p>
<p><strong>Email:</strong> ${escapeHtml(email)}</p>
<p><strong>Their story:</strong><br />${paragraphs(story)}</p>`,
    });
    await sendEmail(resend, {
      from: FROM_EMAIL,
      to: email,
      subject: "We received your Poppy Promise story",
      html: `<p>Hi ${escapeHtml(name)},</p>
<p>Thank you for sharing your story with The Poppy Estate. Our team reads every application personally, and we’ll be in touch.</p>
<p>With love,<br />The Poppy Estate</p>`,
    });
  } catch (error) {
    console.error("Failed to send Poppy Promise application:", error);
    return { status: "error", message: "Something went wrong sending your story. Please try again, or email us at hello@thepoppyestate.com." };
  }
  return { status: "success" };
}
