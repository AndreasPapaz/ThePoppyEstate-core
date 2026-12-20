import { describe, expect, it } from "vitest";
import { chosenEntrees, emptyMfcoSelections, formatCents, MFCO_TAX_PERCENT, mfcoLineDetail, mfcoPdfSectionOrder, mfcoServiceLabel, platedEntreeCounts, priceMfco, validateMfco, type MfcoSelections } from "./pricing";

const menu = (changes: Partial<MfcoSelections>): MfcoSelections => ({ ...emptyMfcoSelections, ...changes });
const amounts = (guests: number, selections: MfcoSelections) => priceMfco(guests, selections).lines.map((l) => [l.id, l.quantity, l.amount]);

describe("MF+Co. pricing", () => {
  it("fills every line with the guest count", () => {
    const selections = menu({
      service: "plated",
      platedEntrees: ["short-rib"],
      appetizers: ["arancini", "fig-crostini", "crab-cakes"],
      stations: ["fruit-cheese", "seafood-bar", "charcuterie"],
      desserts: ["sweets-table", "cupcakes"],
    });
    expect(amounts(150, selections)).toEqual([
      ["entree:short-rib", 150, 1_695_000], // $113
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
    const quote = priceMfco(150, selections);
    expect(formatCents(quote.subtotal)).toBe("$27,000.00");
    expect(formatCents(quote.tax)).toBe("$2,700.00");
    expect(formatCents(quote.total)).toBe("$29,700.00");
    expect(formatCents(quote.perGuest)).toBe("$198.00");
  });

  it("follows a new guest count, except for quantities staff changed", () => {
    const selections = menu({ entree: "chicken-dijon", desserts: ["cupcakes"], quantities: { cupcakes: 60 } });
    expect(amounts(80, selections)).toEqual([
      ["entree", 80, 824_000],
      ["cupcakes", 60, 30_000],
    ]);
  });

  it("adds the plated salad to either service", () => {
    expect(amounts(100, menu({ platedSalad: true }))).toEqual([["plated-salad", 100, 40_000]]);
    expect(amounts(100, menu({ service: "plated", platedSalad: true }))).toEqual([
      ["plated-service", 100, 80_000],
      ["plated-salad", 100, 40_000],
    ]);
    expect(amounts(100, menu({ service: "plated", platedSalad: true, quantities: { "plated-salad": 60 } }))).toEqual([
      ["plated-service", 100, 80_000],
      ["plated-salad", 60, 24_000],
    ]);
  });

  it("orders the estimate with appetizers first, then dinner, then desserts", () => {
    expect(mfcoPdfSectionOrder).toEqual(["appetizers", "stations", "dinner", "desserts"]);
  });

  it("names the service on the estimate", () => {
    expect(mfcoServiceLabel(menu({}))).toBe("Buffet");
    expect(mfcoServiceLabel(menu({ platedSalad: true }))).toBe("Buffet, with a plated salad");
    expect(mfcoServiceLabel(menu({ service: "plated" }))).toBe("Plated");
    expect(mfcoServiceLabel(menu({ service: "plated", platedSalad: true }))).toBe("Plated, with a plated salad");
  });

  it("keeps cents", () => {
    const quote = priceMfco(151, menu({ stations: ["fruit-cheese"] }));
    expect(formatCents(quote.subtotal)).toBe("$981.50");
    expect(formatCents(quote.tax)).toBe("$98.15");
    expect(formatCents(quote.total)).toBe("$1,079.65");
    expect(mfcoLineDetail(quote.lines[0])).toBe("$6.50 × 151 guests");
  });

  it("adds 10% tax on the whole menu", () => {
    expect(MFCO_TAX_PERCENT).toBe(10);
    const quote = priceMfco(60, menu({ desserts: ["cupcakes"] })); // 60 × $5 = $300
    expect([quote.subtotal, quote.tax, quote.total, quote.perGuest]).toEqual([30_000, 3_000, 33_000, 550]);
    expect(priceMfco(100, menu({})).tax).toBe(0);
  });

  it("validates the menu", () => {
    expect(validateMfco(0, menu({}))).toEqual(["Enter a guest count from 1 to 1000."]);
    expect(validateMfco(100, menu({ entree: "lobster" }))).toHaveLength(1);
    expect(validateMfco(100, menu({ sides: ["asparagus", "mac-cheese", "whipped-potato"] }))).toEqual(["Choose up to 2 sides."]);
    expect(validateMfco(100, menu({ quantities: { cupcakes: 2.5 } }))).toEqual(["Quantities must be whole numbers from 0 to 5000."]);
    expect(validateMfco(100, menu({ entree: "salmon-pesto", sides: ["asparagus"] }))).toEqual([]);
  });

  describe("plated entrées", () => {
    const plated = (changes: Partial<MfcoSelections>) => menu({ service: "plated", ...changes });

    it("splits the guest count evenly among the entrées, remainder to the first", () => {
      expect(platedEntreeCounts(100, plated({ platedEntrees: ["short-rib", "chicken-dijon", "gnocchi"] }))).toEqual({
        "short-rib": 34,
        "chicken-dijon": 33,
        gnocchi: 33,
      });
    });

    it("keeps counts staff typed and splits the rest", () => {
      const selections = plated({
        platedEntrees: ["short-rib", "chicken-dijon", "gnocchi"],
        quantities: { "entree:gnocchi": 10 },
      });
      expect(amounts(150, selections)).toEqual([
        ["entree:short-rib", 70, 791_000], // $113
        ["entree:chicken-dijon", 70, 721_000], // $103
        ["entree:gnocchi", 10, 103_000],
        ["plated-service", 150, 120_000],
      ]);
    });

    it("gives the other entrées nothing when typed counts use up the guests", () => {
      const selections = plated({ platedEntrees: ["short-rib", "salmon-pesto"], quantities: { "entree:short-rib": 160 } });
      expect(platedEntreeCounts(150, selections)).toEqual({ "short-rib": 160, "salmon-pesto": 0 });
    });

    it("ignores the plated entrées on a buffet, and the buffet entrée when plated", () => {
      const selections = { platedEntrees: ["short-rib", "gnocchi"], entree: "chicken-dijon" };
      expect(amounts(80, menu(selections))).toEqual([["entree", 80, 824_000]]);
      expect(amounts(80, plated(selections)).map(([id]) => id)).toEqual(["entree:short-rib", "entree:gnocchi", "plated-service"]);
      expect(chosenEntrees(menu(selections))).toEqual(["chicken-dijon"]);
      expect(chosenEntrees(plated(selections))).toEqual(["short-rib", "gnocchi"]);
    });

    it("rejects entrées that aren't on the menu or are chosen twice", () => {
      expect(validateMfco(100, plated({ platedEntrees: ["lobster"] }))).toHaveLength(1);
      expect(validateMfco(100, plated({ platedEntrees: ["gnocchi", "gnocchi"] }))).toHaveLength(1);
      expect(validateMfco(100, plated({ platedEntrees: ["gnocchi", "short-rib"], quantities: { "entree:gnocchi": 40 } }))).toEqual([]);
    });
  });
});
