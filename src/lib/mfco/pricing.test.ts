import { describe, expect, it } from "vitest";
import { emptyMfcoSelections, formatCents, mfcoLineDetail, priceMfco, validateMfco, type MfcoSelections } from "./pricing";

const menu = (changes: Partial<MfcoSelections>): MfcoSelections => ({ ...emptyMfcoSelections, ...changes });
const amounts = (guests: number, selections: MfcoSelections) => priceMfco(guests, selections).lines.map((l) => [l.id, l.quantity, l.amount]);

describe("MF+Co. pricing", () => {
  it("fills every line with the guest count", () => {
    const selections = menu({
      service: "plated",
      entree: "short-rib",
      appetizers: ["arancini", "fig-crostini", "crab-cakes"],
      stations: ["fruit-cheese", "seafood-bar", "charcuterie"],
      desserts: ["sweets-table", "cupcakes"],
    });
    expect(amounts(150, selections)).toEqual([
      ["entree", 150, 1_695_000], // $113
      ["plated-service", 150, 120_000], // $8
      ["arancini", 150, 60_000], // $4
      ["fig-crostini", 150, 60_000],
      ["crab-cakes", 150, 90_000], // $6
      ["fruit-cheese", 150, 97_500], // $6.50
      ["seafood-bar", 150, 225_000], // $15
      ["charcuterie", 150, 172_500], // $11.50
      ["sweets-table", 150, 105_000], // $7
      ["cupcakes", 150, 75_000], // $5 each
    ]);
    expect(formatCents(priceMfco(150, selections).total)).toBe("$27,000.00");
  });

  it("follows a new guest count, except for quantities staff changed", () => {
    const selections = menu({ entree: "chicken-dijon", desserts: ["cupcakes"], quantities: { cupcakes: 60 } });
    expect(amounts(80, selections)).toEqual([
      ["entree", 80, 824_000],
      ["cupcakes", 60, 30_000],
    ]);
  });

  it("adds the plated salad only to buffet service", () => {
    expect(amounts(100, menu({ platedSalad: true }))).toEqual([["plated-salad", 100, 40_000]]);
    expect(amounts(100, menu({ service: "plated", platedSalad: true }))).toEqual([["plated-service", 100, 80_000]]);
  });

  it("keeps cents", () => {
    const quote = priceMfco(151, menu({ stations: ["fruit-cheese"] }));
    expect(formatCents(quote.total)).toBe("$981.50");
    expect(mfcoLineDetail(quote.lines[0])).toBe("$6.50 × 151 guests");
  });

  it("validates the menu", () => {
    expect(validateMfco(0, menu({}))).toEqual(["Enter a guest count from 1 to 1000."]);
    expect(validateMfco(100, menu({ entree: "lobster" }))).toHaveLength(1);
    expect(validateMfco(100, menu({ sides: ["asparagus", "mac-cheese", "whipped-potato"] }))).toEqual(["Choose up to 2 sides."]);
    expect(validateMfco(100, menu({ quantities: { cupcakes: 2.5 } }))).toEqual(["Quantities must be whole numbers from 0 to 5000."]);
    expect(validateMfco(100, menu({ entree: "salmon-pesto", sides: ["asparagus"] }))).toEqual([]);
  });
});
