import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sent = vi.hoisted(() => [] as { to: string | string[]; subject: string; html: string }[]);

vi.mock("resend", () => ({
  Resend: class {
    emails = {
      send: async (payload: { to: string | string[]; subject: string; html: string }) => {
        sent.push(payload);
        return { data: { id: "test" }, error: null };
      },
    };
  },
}));
vi.mock("@/lib/request-context", () => ({
  getRequestContext: async () => ({ ip: "127.0.0.1", userAgent: "vitest" }),
}));

import { verifyHandoff } from "@/lib/quote/handoff";
import { HONEYPOT_FIELD } from "@/lib/bot-protection";
import { submitInquiry } from "./actions";

const SECRET = "q".repeat(32);

function inquiry(overrides: Record<string, string> = {}): FormData {
  const fields: Record<string, string> = {
    formName: "contact",
    firstName: "Sam",
    lastName: "Rivera",
    fianceName: "Alex",
    fianceLastName: "Chen",
    email: "sam@example.com",
    phone: "(630) 555-0100",
    eventType: "Wedding",
    eventName: "Sam & Alex",
    eventDate: "2099-06-12",
    guestCount: "150",
    message: "We'd love to tour!",
    hearAboutUs: "Instagram",
    ...overrides,
  };
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) formData.set(key, value);
  return formData;
}

beforeEach(() => {
  sent.length = 0;
  vi.stubEnv("QUOTE_SIGNING_SECRET", SECRET);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("submitInquiry", () => {
  it("includes the event type and fiancé in both emails", async () => {
    await submitInquiry({ status: "idle" }, inquiry());
    expect(sent).toHaveLength(2);
    const [venue, guest] = sent;
    expect(venue.to).toEqual(["hello@thepoppyestate.com", "rachel@thepoppyestate.com"]);
    expect(venue.html).toContain("<strong>Event Type:</strong> Wedding");
    expect(venue.html).toContain("<strong>Fiancé Name:</strong> Alex Chen");
    expect(guest.html).toContain("<strong>Event Type:</strong> Wedding");
  });

  it("returns a signed quote hand-off with the inquiry's details", async () => {
    const state = await submitInquiry({ status: "idle" }, inquiry());
    expect(state.status).toBe("success");
    const quote = state.status === "success" ? state.quote : undefined;
    expect(quote?.details).toMatchObject({ eventType: "Wedding", eventDate: "2099-06-12", guestCount: 150, email: "sam@example.com" });
    const verified = verifyHandoff(quote?.token, SECRET);
    expect(verified.ok && verified.handoff.guestCount).toBe(150);
  });

  it("rejects an unknown event type without sending email", async () => {
    const state = await submitInquiry({ status: "idle" }, inquiry({ eventType: "Gala" }));
    expect(state).toMatchObject({ status: "error", fieldErrors: { eventType: "Please select the type of event." } });
    expect(sent).toHaveLength(0);
  });

  it("gives a bot submission no hand-off", async () => {
    const state = await submitInquiry({ status: "idle" }, inquiry({ [HONEYPOT_FIELD]: "http://spam.example" }));
    expect(state).toEqual({ status: "success" });
    expect(sent).toHaveLength(0);
  });

  it("offers no quote when the signing secret isn't configured", async () => {
    vi.stubEnv("QUOTE_SIGNING_SECRET", "");
    const state = await submitInquiry({ status: "idle" }, inquiry());
    expect(state).toEqual({ status: "success", quote: undefined });
    expect(sent).toHaveLength(2);
  });
});
