import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Sent = { to: string | string[]; subject: string; html: string; replyTo?: string };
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

import { HONEYPOT_FIELD } from "@/lib/bot-protection";
import { submitPromiseApplication } from "./actions";

const idle = { status: "idle" } as const;

function request(overrides: Record<string, string> = {}): FormData {
  const fields: Record<string, string> = {
    formName: "poppy-promise",
    formRenderedAt: String(Date.now() - 10_000),
    name: "Sam Rivera",
    partnerName: "Alex Chen",
    email: "sam@example.com",
    story: "We met in 2019.\nIt's been a hard year <3",
    ...overrides,
  };
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) formData.append(key, value);
  return formData;
}

beforeEach(() => {
  mail.sent.length = 0;
  mail.fail = false;
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("submitPromiseApplication", () => {
  it("emails the application to the venue and a confirmation to the applicant", async () => {
    expect(await submitPromiseApplication(idle, request())).toEqual({ status: "success" });
    const [venue, applicant] = mail.sent;
    expect(venue.to).toEqual(["hello@thepoppyestate.com", "rachel@thepoppyestate.com"]);
    expect(venue.replyTo).toBe("sam@example.com");
    expect(venue.subject).toBe("Poppy Promise application from Sam Rivera & Alex Chen");
    expect(venue.html).toContain("We met in 2019.<br />It&#39;s been a hard year &lt;3");
    expect(applicant.to).toBe("sam@example.com");
    expect(applicant.html).toContain("Hi Sam Rivera,");
  });

  it("reports each missing or invalid field", async () => {
    const state = await submitPromiseApplication(idle, request({ name: " ", partnerName: "", email: "nope", story: "" }));
    expect(state).toEqual({
      status: "error",
      fieldErrors: {
        name: "Your full name is required.",
        partnerName: "Your partner’s full name is required.",
        email: "Enter a valid email address.",
        story: "Please share a little of your story.",
      },
    });
    expect(mail.sent).toHaveLength(0);
  });

  it("gives bots a quiet success without sending anything", async () => {
    expect(await submitPromiseApplication(idle, request({ [HONEYPOT_FIELD]: "spam" }))).toEqual({ status: "success" });
    expect(await submitPromiseApplication(idle, request({ formRenderedAt: String(Date.now() - 500) }))).toEqual({ status: "success" });
    expect(mail.sent).toHaveLength(0);
  });

  it("says so when the email can't be sent", async () => {
    mail.fail = true;
    const state = await submitPromiseApplication(idle, request());
    expect(state.status).toBe("error");
  });
});
