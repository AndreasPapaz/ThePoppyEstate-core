import { describe, expect, it } from "vitest";
import type { HandoffDetails } from "./handoff";
import { clearQuoteAccess, loadQuoteAccess, QUOTE_ACCESS_MS, SAVED_QUOTE_KEY, saveQuoteAccess } from "./savedQuote";

const NOW = Date.UTC(2026, 11, 12, 18, 0, 0);
const details: HandoffDetails = {
  firstName: "Sam",
  lastName: "Rivera",
  email: "sam@example.com",
  phone: "(630) 555-0100",
  eventType: "Non-wedding",
  eventDate: "2027-06-12",
  guestCount: 40,
};

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
  };
}

describe("saved quote access", () => {
  it("remembers the estimator for 15 days", () => {
    const storage = memoryStorage();
    saveQuoteAccess("tok.sig", details, NOW, storage);
    expect(QUOTE_ACCESS_MS).toBe(15 * 24 * 60 * 60 * 1000);
    expect(loadQuoteAccess(NOW + QUOTE_ACCESS_MS - 1, storage)).toEqual({ token: "tok.sig", details, expiresAt: NOW + QUOTE_ACCESS_MS });
  });

  it("forgets it once expired", () => {
    const storage = memoryStorage();
    saveQuoteAccess("tok.sig", details, NOW, storage);
    expect(loadQuoteAccess(NOW + QUOTE_ACCESS_MS, storage)).toBeNull();
    expect(storage.items.has(SAVED_QUOTE_KEY)).toBe(false);
  });

  it.each(["not json", "{}", JSON.stringify({ token: "t", expiresAt: NOW + 1, details: { ...details, eventType: "Shower" } })])(
    "ignores and clears unreadable data %#",
    (raw) => {
      const storage = memoryStorage();
      storage.setItem(SAVED_QUOTE_KEY, raw);
      expect(loadQuoteAccess(NOW, storage)).toBeNull();
      expect(storage.items.has(SAVED_QUOTE_KEY)).toBe(false);
    },
  );

  it("can be cleared", () => {
    const storage = memoryStorage();
    saveQuoteAccess("tok.sig", details, NOW, storage);
    clearQuoteAccess(storage);
    expect(loadQuoteAccess(NOW, storage)).toBeNull();
  });

  it("does nothing without storage", () => {
    expect(() => saveQuoteAccess("tok.sig", details, NOW, null)).not.toThrow();
    expect(loadQuoteAccess(NOW, null)).toBeNull();
  });
});
