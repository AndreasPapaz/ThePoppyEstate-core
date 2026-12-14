import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/request-context", () => ({
  getRequestContext: async () => ({ ip: "127.0.0.1", userAgent: "vitest" }),
}));

import { HONEYPOT_FIELD } from "@/lib/bot-protection";
import { verifyHandoff } from "@/lib/quote/handoff";
import { startTourGuestQuote } from "./actions";

const SECRET = "q".repeat(32);
const idle = { status: "idle" } as const;

function request(overrides: Record<string, string> = {}): FormData {
  const fields: Record<string, string> = {
    formName: "quote-estimator",
    formRenderedAt: String(Date.now() - 10_000),
    eventType: "Non-wedding",
    email: " pat@example.com ",
    eventDate: "2027-06-12",
    guestCount: "120",
    ...overrides,
  };
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) formData.append(key, value);
  return formData;
}

beforeEach(() => {
  vi.stubEnv("QUOTE_SIGNING_SECRET", SECRET);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("startTourGuestQuote", () => {
  it("opens the estimator with a signed hand-off marked as a tour guest", async () => {
    const state = await startTourGuestQuote(idle, request());
    expect(state.status).toBe("success");
    if (state.status !== "success" || !state.quote) throw new Error("expected a quote");
    expect(state.quote.details).toEqual({ email: "pat@example.com", eventType: "Non-wedding", eventDate: "2027-06-12", guestCount: 120, source: "tour-guest" });
    const verified = verifyHandoff(state.quote.token, SECRET);
    expect(verified.ok && verified.handoff.source).toBe("tour-guest");
  });

  it("reports each invalid field", async () => {
    const state = await startTourGuestQuote(idle, request({ eventType: "Gala", email: "nope", eventDate: "2020-01-01", guestCount: "0" }));
    expect(state).toEqual({
      status: "error",
      fieldErrors: {
        eventType: "Event type is required.",
        email: "Enter a valid email address.",
        eventDate: "The date can't be in the past.",
        guestCount: "Enter a number of guests between 1 and 1000.",
      },
    });
  });

  it("gives bots a quiet success with no estimator", async () => {
    expect(await startTourGuestQuote(idle, request({ [HONEYPOT_FIELD]: "spam" }))).toEqual({ status: "success" });
    expect(await startTourGuestQuote(idle, request({ formRenderedAt: String(Date.now() - 500) }))).toEqual({ status: "success" });
  });

  it("explains when quotes aren't configured", async () => {
    vi.stubEnv("QUOTE_SIGNING_SECRET", "");
    const state = await startTourGuestQuote(idle, request());
    expect(state.status).toBe("error");
  });
});
