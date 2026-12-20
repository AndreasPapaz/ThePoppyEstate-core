import { describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ admin: true }));
vi.mock("../session", () => ({
  requireAdmin: async () => {
    if (!auth.admin) throw new Error("NEXT_REDIRECT /admin/login");
  },
}));

import { emptyMfcoSelections } from "@/lib/mfco/pricing";
import { createMfcoQuotePdf, type MfcoPdfRequest } from "./actions";

const request = (changes: Partial<MfcoPdfRequest> = {}): MfcoPdfRequest => ({
  guests: 150,
  eventDate: "2027-06-12",
  preparedFor: "Sam & Alex",
  selections: { ...emptyMfcoSelections, service: "plated", platedEntrees: ["short-rib", "gnocchi"], salad: "kale-caesar", sides: ["asparagus", "mac-cheese"], appetizers: ["arancini"], stations: ["seafood-bar"], desserts: ["cupcakes"], quantities: { cupcakes: 100, "entree:gnocchi": 20 } },
  ...changes,
});

describe("createMfcoQuotePdf", () => {
  it("returns a PDF", async () => {
    const result = await createMfcoQuotePdf(request());
    expect(result).toMatchObject({ status: "success", filename: "MF-Co-Catering-Quote-2027-06-12.pdf" });
    if (result.status === "success") expect(Buffer.from(result.pdf, "base64").subarray(0, 4).toString()).toBe("%PDF");
  }, 30_000);

  it("needs an entrée and a valid menu", async () => {
    expect(await createMfcoQuotePdf(request({ selections: { ...emptyMfcoSelections } }))).toEqual({ status: "error", message: "Choose an entrée." });
    expect(await createMfcoQuotePdf(request({ selections: { ...emptyMfcoSelections, service: "plated", entree: "short-rib" } }))).toEqual({ status: "error", message: "Choose an entrée." });
    expect(await createMfcoQuotePdf(request({ guests: 0 }))).toMatchObject({ status: "error", message: expect.stringContaining("guest count") });
    expect(await createMfcoQuotePdf(request({ eventDate: "2027-02-30" }))).toEqual({ status: "error", message: "Enter a valid event date." });
  });

  it("is for staff only", async () => {
    auth.admin = false;
    await expect(createMfcoQuotePdf(request())).rejects.toThrow("NEXT_REDIRECT");
    auth.admin = true;
  });
});
