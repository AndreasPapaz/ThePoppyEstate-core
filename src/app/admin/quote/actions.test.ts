import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Sent = { to: string | string[]; subject: string; html: string; attachments?: { filename: string; content: Buffer }[] };
const mail = vi.hoisted(() => ({ sent: [] as Sent[] }));
const auth = vi.hoisted(() => ({ admin: true }));

vi.mock("resend", () => ({
  Resend: class {
    emails = {
      send: async (payload: Sent) => {
        mail.sent.push(payload);
        return { data: { id: "test" }, error: null };
      },
    };
  },
}));
vi.mock("../session", () => ({
  requireAdmin: async () => {
    if (!auth.admin) throw new Error("NEXT_REDIRECT /admin/login");
  },
}));

import { addDays, formatLongDate } from "@/lib/quote/dates";
import { quoteDates } from "@/lib/quote/quoteMeta";
import { createStaffQuote } from "./actions";

const idle = { status: "idle" } as const;

/** Wedding, June 12, 2027, 150 guests, Ceremony + Beer, Wine + Liquor: $16,185 before any discount. */
function request(overrides: Record<string, string> = {}): FormData {
  const fields: Record<string, string> = {
    eventType: "Wedding",
    eventDate: "2027-06-12",
    guestCount: "150",
    ceremony: "on",
    barPackage: "beer-wine-liquor",
    intent: "download",
    ...overrides,
  };
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) formData.append(key, value);
  return formData;
}

beforeEach(() => {
  mail.sent.length = 0;
  auth.admin = true;
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("createStaffQuote", () => {
  it("returns a PDF to download without an email address", async () => {
    const state = await createStaffQuote(idle, request());
    if (state.status !== "success") throw new Error(JSON.stringify(state));
    expect(state.filename).toBe("Poppy-Estate-Quote-2027-06-12.pdf");
    expect(Buffer.from(state.pdf!, "base64").subarray(0, 5).toString()).toBe("%PDF-");
    expect(mail.sent).toHaveLength(0);
  }, 30_000);

  it("emails the discounted quote to the client only", async () => {
    const state = await createStaffQuote(
      idle,
      request({ intent: "email", email: " pat@example.com ", discountKind: "percent", discountValue: "10%" }),
    );
    expect(state).toEqual({ status: "success", filename: "Poppy-Estate-Quote-2027-06-12.pdf", email: "pat@example.com" });
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].to).toBe("pat@example.com");
    expect(mail.sent[0].html).toContain("Hi there,");
    // 10% of the $8,250 venue rental + $1,500 ceremony comes off the $16,185 total.
    expect(mail.sent[0].html).toContain("$15,210");
    expect(mail.sent[0].attachments![0].content.subarray(0, 5).toString()).toBe("%PDF-");
  }, 30_000);

  it("prices staff add-ons on the server", async () => {
    const state = await createStaffQuote(
      idle,
      request({ intent: "email", email: "pat@example.com", specialtyCocktail: "on", dinnerWine: "on", customBeers: "24" }),
    );
    expect(state.status).toBe("success");
    // $16,185 + cocktail $750 + wine $2,100 + beer $360, with 10% alcohol tax on the $3,210 of add-ons.
    expect(mail.sent[0].html).toContain("$19,716");
  }, 30_000);

  it("prices additions on the server", async () => {
    const formData = request({ intent: "email", email: "pat@example.com" });
    for (const [category, description, price, basis] of [
      ["misc", "Photo booth", "$850", "flat"],
      ["alcohol", "Whiskey tasting", "12.50", "perGuest"],
    ]) {
      formData.append("additionCategory", category);
      formData.append("additionDescription", description);
      formData.append("additionPrice", price);
      formData.append("additionBasis", basis);
    }
    expect((await createStaffQuote(idle, formData)).status).toBe("success");
    // $16,185 + $850 + $1,875 whiskey with $188 alcohol tax (10%, rounded).
    expect(mail.sent[0].html).toContain("$19,098");
  }, 30_000);

  it("rejects an addition without a description", async () => {
    const formData = request();
    formData.append("additionCategory", "misc");
    formData.append("additionDescription", "");
    formData.append("additionPrice", "100");
    formData.append("additionBasis", "flat");
    expect(await createStaffQuote(idle, formData)).toEqual({ status: "error", message: "Item 1: add a description." });
    // A completely blank row is just ignored.
    const blank = request();
    for (const [name, value] of [["additionCategory", "misc"], ["additionDescription", ""], ["additionPrice", ""], ["additionBasis", "flat"]]) blank.append(name, value);
    expect((await createStaffQuote(idle, blank)).status).toBe("success");
  });

  it("adds the outside catering fee", async () => {
    await createStaffQuote(idle, request({ intent: "email", email: "pat@example.com", outsideCatering: "on" }));
    expect(mail.sent[0].html).toContain("$17,185");
  }, 30_000);

  it("adds or waives the holiday fee when staff set it", async () => {
    // The base quote (not a holiday weekend) is $16,185; the fee adds $2,500.
    await createStaffQuote(idle, request({ intent: "email", email: "pat@example.com", holidayFee: "on" }));
    expect(mail.sent.at(-1)!.html).toContain("$18,685");
    await createStaffQuote(idle, request({ intent: "email", email: "pat@example.com", holidayFee: "off" }));
    expect(mail.sent.at(-1)!.html).toContain("$16,185");
  }, 30_000);

  it("enforces the 24-beer minimum", async () => {
    expect(await createStaffQuote(idle, request({ customBeers: "6" }))).toEqual({ status: "error", message: "Your own beer has a 24-beer minimum." });
  });

  it("greets the client by the Prepared for name and is valid for 15 days by default", async () => {
    await createStaffQuote(idle, request({ intent: "email", email: "pat@example.com", preparedFor: "  Pat   & Jordan " }));
    const { issuedOn } = quoteDates();
    expect(mail.sent[0].html).toContain("Hi Pat &amp; Jordan,");
    expect(mail.sent[0].html).toContain(formatLongDate(addDays(issuedOn, 15)));
  }, 30_000);

  it("uses the valid-through date staff choose, but not one in the past", async () => {
    await createStaffQuote(idle, request({ intent: "email", email: "pat@example.com", validThrough: "2027-03-01" }));
    expect(mail.sent[0].html).toContain("March 1, 2027");
    expect(await createStaffQuote(idle, request({ validThrough: "2020-01-01" }))).toEqual({
      status: "error",
      message: 'The "valid through" date can\'t be in the past.',
    });
  }, 30_000);

  it("needs an email address to send", async () => {
    expect(await createStaffQuote(idle, request({ intent: "email" }))).toEqual({
      status: "error",
      message: "Add the client's email address to send the quote.",
    });
    expect(await createStaffQuote(idle, request({ email: "not-an-email" }))).toEqual({
      status: "error",
      message: "Enter a valid email address, or leave it blank.",
    });
  });

  it("rejects a discount it can't read", async () => {
    expect(await createStaffQuote(idle, request({ discountValue: "lots" }))).toEqual({
      status: "error",
      message: "Enter the discount as a number, like 500 or 10.",
    });
    expect(await createStaffQuote(idle, request({ discountKind: "percent", discountValue: "120" }))).toEqual({
      status: "error",
      message: "A percentage discount can't be more than 100%.",
    });
  });

  it("refuses anyone who isn't signed in", async () => {
    auth.admin = false;
    await expect(createStaffQuote(idle, request())).rejects.toThrow("NEXT_REDIRECT");
  });
});
