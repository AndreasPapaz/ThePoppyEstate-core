import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Sent = { to: string | string[]; subject: string; html: string; replyTo?: string; attachments?: { filename: string; content: Buffer }[] };
const mail = vi.hoisted(() => ({ sent: [] as Sent[], fail: false }));

vi.mock("resend", () => ({
  Resend: class {
    emails = {
      send: async (payload: Sent) => {
        if (mail.fail) return { data: null, error: { name: "application_error", message: "down" } };
        mail.sent.push(payload);
        return { data: { id: "test" }, error: null };
      },
    };
  },
}));
vi.mock("@/lib/request-context", () => ({
  getRequestContext: async () => ({ ip: "127.0.0.1", userAgent: "vitest" }),
}));

import { HANDOFF_TTL_MS, signHandoff, type HandoffDetails } from "@/lib/quote/handoff";
import { HONEYPOT_FIELD } from "@/lib/bot-protection";
import { saveQuote } from "./actions";

const SECRET = "q".repeat(32);
const details: HandoffDetails = {
  firstName: "Sam",
  lastName: "Rivera",
  fianceName: "Alex",
  fianceLastName: "Chen",
  email: "sam@example.com",
  phone: "(630) 555-0100",
  eventType: "Wedding",
  eventDate: "2027-06-12",
  guestCount: 150,
};

/** The worked example: Wedding, June 12, 2027, 150 guests, Ceremony + Beer, Wine + Liquor. */
function request(overrides: Record<string, string | string[]> = {}, token = signHandoff(details, SECRET)): FormData {
  const fields: Record<string, string | string[]> = {
    formName: "quote",
    token,
    eventType: "Wedding",
    eventDate: "2027-06-12",
    guestCount: "150",
    ceremony: "on",
    barPackage: "beer-wine-liquor",
    ...overrides,
  };
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    for (const v of Array.isArray(value) ? value : [value]) formData.append(key, v);
  }
  return formData;
}

const idle = { status: "idle" } as const;

beforeEach(() => {
  mail.sent.length = 0;
  mail.fail = false;
  vi.stubEnv("QUOTE_SIGNING_SECRET", SECRET);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("saveQuote", () => {
  it("emails the PDF to the venue and the visitor", async () => {
    const state = await saveQuote(idle, request());
    expect(state).toEqual({ status: "success", email: "sam@example.com" });
    expect(mail.sent).toHaveLength(2);
    const [venue, guest] = mail.sent;

    expect(venue.to).toEqual(["hello@thepoppyestate.com", "rachel@thepoppyestate.com"]);
    expect(venue.replyTo).toBe("sam@example.com");
    expect(venue.subject).toMatch(/^New quote from Sam Rivera: Wedding, June 12, 2027, \$16,185$/);
    for (const text of ["Sam Rivera", "Alex Chen", "sam@example.com", "(630) 555-0100", "Wedding", "June 12, 2027", "150", "$16,185"]) {
      expect(venue.html).toContain(text);
    }
    expect(venue.html).not.toContain("Their inquiry said");

    expect(guest.to).toBe("sam@example.com");
    expect(guest.subject).toBe("Your quote from The Poppy Estate");
    expect(guest.html).toContain("$16,185");
    for (const email of [venue, guest]) expect(email.html).not.toMatch(/PE-\d{6}|Quote number/i);

    for (const email of [venue, guest]) {
      expect(email.attachments).toHaveLength(1);
      expect(email.attachments![0].filename).toBe("Poppy-Estate-Quote-2027-06-12.pdf");
      expect(email.attachments![0].content.subarray(0, 5).toString()).toBe("%PDF-");
    }
  }, 30_000);

  it("quotes a tour guest from the private link, who gave no name or phone", async () => {
    const tourGuest: HandoffDetails = { email: "pat@example.com", eventType: "Wedding", eventDate: "2027-06-12", guestCount: 150, source: "tour-guest" };
    const state = await saveQuote(idle, request({ guestCount: "120" }, signHandoff(tourGuest, SECRET)));
    expect(state).toEqual({ status: "success", email: "pat@example.com" });
    const [venue, guest] = mail.sent;
    expect(venue.subject).toMatch(/^New quote from pat@example\.com: Wedding, June 12, 2027, /);
    expect(venue.html).toContain("Private quote link for guests who toured before the estimator");
    expect(venue.html).toContain("<strong>They first entered:</strong> Wedding, June 12, 2027, 150 guests");
    expect(venue.html).not.toMatch(/undefined|<strong>Name:|<strong>Phone:/);
    expect(guest.html).toContain("Hi there,");
    expect(guest.attachments![0].content.subarray(0, 5).toString()).toBe("%PDF-");
  }, 30_000);

  it("ignores staff-only add-ons sent from a visitor's form", async () => {
    await saveQuote(idle, request({ specialtyCocktail: "on", dinnerWine: "on", customBeers: "100", premiumLiquors: "3", outsideCatering: "on" }));
    expect(mail.sent[0].subject).toMatch(/\$16,185$/);
  }, 30_000);

  it("always applies holiday pricing, even if the staff-only holiday toggle is sent", async () => {
    // Sun May 30, 2027 (Memorial Day weekend): the Saturday rate, like Sat June 12, plus the $2,500 holiday fee.
    for (const holidayFee of [undefined, "off", "on"]) {
      mail.sent.length = 0;
      await saveQuote(idle, request({ eventDate: "2027-05-30", ...(holidayFee ? { holidayFee } : {}) }));
      expect(mail.sent[0].subject).toMatch(/\$18,685$/);
    }
    // Off a holiday weekend, the fee can't be added either.
    mail.sent.length = 0;
    await saveQuote(idle, request({ holidayFee: "on" }));
    expect(mail.sent[0].subject).toMatch(/\$16,185$/);
  }, 30_000);

  it("sends the visitor's copy to a different address when they change it", async () => {
    const state = await saveQuote(idle, request({ sendTo: " alex@example.com " }));
    expect(state).toEqual({ status: "success", email: "alex@example.com" });
    const [venue, guest] = mail.sent;
    expect(venue.to).toEqual(["hello@thepoppyestate.com", "rachel@thepoppyestate.com"]);
    expect(venue.replyTo).toBe("alex@example.com");
    expect(venue.html).toContain("<strong>Email:</strong> sam@example.com");
    expect(venue.html).toContain("<strong>Quote sent to:</strong> alex@example.com");
    expect(guest.to).toBe("alex@example.com");
  }, 30_000);

  it("uses the inquiry's address when the send-to field is blank or unchanged", async () => {
    await saveQuote(idle, request({ sendTo: "" }));
    await saveQuote(idle, request({ sendTo: "Sam@Example.com" }));
    expect(mail.sent[1].to).toBe("sam@example.com");
    expect(mail.sent[0].html).not.toContain("Quote sent to");
    expect(mail.sent[3].html).not.toContain("Quote sent to");
  }, 30_000);

  it("rejects an invalid send-to address without sending anything", async () => {
    const state = await saveQuote(idle, request({ sendTo: "not-an-email" }));
    expect(state).toEqual({ status: "error", message: "Enter a valid email address to send your quote to." });
    expect(mail.sent).toHaveLength(0);
  });

  it("quotes the event details as edited, and tells the venue what the inquiry said", async () => {
    await saveQuote(idle, request({ eventType: "Non-wedding", eventDate: "2029-12-11", guestCount: "40", ceremony: "", extraHours: "1", barPackage: "beer-wine" }));
    const [venue] = mail.sent;
    // Tue Dec 11, 2029 non-wedding weekday $2,500 + 1 extra hour $275 + Beer + Wine $1,160 + $340 minimum adjustment; tax $150.
    expect(venue.subject).toMatch(/: Non-wedding, December 11, 2029, \$4,425$/);
    expect(venue.html).toContain("<strong>Their inquiry said:</strong> Wedding, June 12, 2027, 150 guests");
    expect(venue.attachments![0].filename).toBe("Poppy-Estate-Quote-2029-12-11.pdf");
  }, 30_000);

  it("ignores prices and totals sent from the browser", async () => {
    await saveQuote(idle, request({ total: "1", subtotal: "1", alcoholTax: "0", venueRental: "1" }));
    expect(mail.sent[0].subject).toContain("$16,185");
  }, 30_000);

  it("rejects a tampered hand-off", async () => {
    const [payload, signature] = signHandoff(details, SECRET).split(".");
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    const tampered = `${Buffer.from(JSON.stringify({ ...data, email: "someone@else.com" })).toString("base64url")}.${signature}`;
    const state = await saveQuote(idle, request({}, tampered));
    expect(state).toEqual({ status: "error", message: "We couldn't verify your inquiry. Please enter your details again to build a new quote.", accessLost: true });
    expect(mail.sent).toHaveLength(0);
  });

  it("rejects a missing hand-off", async () => {
    const state = await saveQuote(idle, request({ token: "" }));
    expect(state.status).toBe("error");
    expect(mail.sent).toHaveLength(0);
  });

  it("rejects an expired hand-off", async () => {
    const token = signHandoff(details, SECRET, Date.now() - HANDOFF_TTL_MS - 1000);
    const state = await saveQuote(idle, request({}, token));
    expect(state).toEqual({ status: "error", message: "This quote has expired. Please enter your details again to build a new quote.", accessLost: true });
    expect(mail.sent).toHaveLength(0);
  });

  it.each([
    [{ barPackage: "" }, "Choose a bar package."],
    [{ barPackage: "free-bar" }, "Choose a bar package."],
    [{ eventType: "Gala" }, "Choose an event type."],
    [{ eventDate: "2020-01-01" }, "Event date can't be in the past."],
    [{ eventDate: "soon" }, "Enter a valid event date."],
    [{ guestCount: "0" }, "Enter a number of guests between 1 and 1000."],
    [{ guestCount: "1500" }, "Enter a number of guests between 1 and 1000."],
    [{ guestCount: "12.5" }, "Enter a number of guests between 1 and 1000."],
  ])("rejects invalid input %o", async (overrides, message) => {
    const state = await saveQuote(idle, request(overrides));
    expect(state).toEqual({ status: "error", message });
    expect(mail.sent).toHaveLength(0);
  });

  it("no longer accepts No bar", async () => {
    expect(await saveQuote(idle, request({ barPackage: "no-bar" }))).toEqual({ status: "error", message: "Choose a bar package." });
    expect(mail.sent).toHaveLength(0);
  });

  it("shows success to a bot but sends nothing", async () => {
    expect(await saveQuote(idle, request({ [HONEYPOT_FIELD]: "http://spam.example" }))).toEqual({ status: "success" });
    expect(await saveQuote(idle, request({ formRenderedAt: String(Date.now() - 500) }))).toEqual({ status: "success" });
    expect(mail.sent).toHaveLength(0);
  });

  it("reports an email failure without claiming success", async () => {
    mail.fail = true;
    const state = await saveQuote(idle, request());
    expect(state).toEqual({
      status: "error",
      message: "Something went wrong sending your quote. Please try again, or email us at hello@thepoppyestate.com.",
    });
  }, 30_000);
});
