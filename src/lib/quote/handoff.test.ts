import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { HANDOFF_TTL_MS, readQuoteSecret, signHandoff, verifyHandoff, type HandoffDetails } from "./handoff";

const SECRET = "s".repeat(32);
const NOW = Date.UTC(2026, 11, 11, 18, 0, 0);
const details: HandoffDetails = {
  firstName: "Sam",
  lastName: "Rivera",
  fianceName: "Alex",
  email: "sam@example.com",
  phone: "(630) 555-0100",
  eventType: "Wedding",
  eventDate: "2027-06-12",
  guestCount: 150,
};

/** Re-encodes the payload with changes, keeping the original signature. */
function tamper(token: string, changes: Record<string, unknown>): string {
  const [payload, signature] = token.split(".");
  const data = JSON.parse(Buffer.from(payload, "base64url").toString());
  return `${Buffer.from(JSON.stringify({ ...data, ...changes })).toString("base64url")}.${signature}`;
}

describe("quote hand-off", () => {
  it("round-trips the inquiry details", () => {
    const result = verifyHandoff(signHandoff(details, SECRET, NOW), SECRET, NOW + 1000);
    expect(result).toEqual({ ok: true, handoff: { ...details, iat: NOW } });
  });

  it.each([{ guestCount: 15 }, { eventDate: "2027-01-12" }, { eventType: "Non-wedding" }])("rejects a tampered %o", (changes) => {
    expect(verifyHandoff(tamper(signHandoff(details, SECRET, NOW), changes), SECRET, NOW)).toEqual({ ok: false, reason: "invalid" });
  });

  it("reads a link issued before the Wedding / Non-wedding split as Non-wedding", () => {
    const payload = Buffer.from(JSON.stringify({ ...details, eventType: "Corporate", iat: NOW })).toString("base64url");
    const token = `${payload}.${createHmac("sha256", SECRET).update(payload).digest("base64url")}`;
    expect(verifyHandoff(token, SECRET, NOW)).toMatchObject({ ok: true, handoff: { eventType: "Non-wedding" } });
  });

  it("rejects a token signed with another secret", () => {
    expect(verifyHandoff(signHandoff(details, "x".repeat(32), NOW), SECRET, NOW)).toEqual({ ok: false, reason: "invalid" });
  });

  it("expires after 15 days", () => {
    expect(HANDOFF_TTL_MS).toBe(15 * 24 * 60 * 60 * 1000);
    const token = signHandoff(details, SECRET, NOW);
    expect(verifyHandoff(token, SECRET, NOW + HANDOFF_TTL_MS).ok).toBe(true);
    expect(verifyHandoff(token, SECRET, NOW + HANDOFF_TTL_MS + 1)).toEqual({ ok: false, reason: "expired" });
  });

  it.each([undefined, "", "abc", "a.b", 42, `${"a".repeat(5000)}.${"b".repeat(43)}`])("rejects malformed token %#", (token) => {
    expect(verifyHandoff(token, SECRET, NOW)).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects a validly signed payload that isn't a hand-off", () => {
    const payload = Buffer.from(JSON.stringify({ hello: "world" })).toString("base64url");
    const signature = createHmac("sha256", SECRET).update(payload).digest("base64url");
    expect(verifyHandoff(`${payload}.${signature}`, SECRET, NOW)).toEqual({ ok: false, reason: "invalid" });
  });

  it("requires a secret of at least 32 characters", () => {
    expect(readQuoteSecret({})).toBeNull();
    expect(readQuoteSecret({ QUOTE_SIGNING_SECRET: "short" })).toBeNull();
    expect(readQuoteSecret({ QUOTE_SIGNING_SECRET: SECRET })).toBe(SECRET);
  });
});
