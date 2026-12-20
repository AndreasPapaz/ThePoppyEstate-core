/**
 * Pricing for the staff MF+Co. Quote Builder. Pure, so the builder and the
 * server PDF action price a menu the same way. Amounts are in cents, since
 * menu prices like $6.50 per person don't come to whole dollars.
 */
import { desserts, enhancements, entreeGroups, mfcoService, passedAppetizers, salads, sides, SIDES_TO_CHOOSE, type MenuItem } from "@/content/mfco";

export const MFCO_MAX_GUESTS = 1000;
export const MFCO_MAX_QUANTITY = 5000;
/** Tax on the whole MF+Co. menu, as a whole-number percentage. */
export const MFCO_TAX_PERCENT = 10;

export type ServiceStyle = "buffet" | "plated";

export type MfcoSelections = {
  service: ServiceStyle;
  /** Plated salad upgrade, with either service. */
  platedSalad: boolean;
  appetizers: string[];
  /** Stationary appetizers (the menu's "enhancements"). */
  stations: string[];
  /** Buffet: one entrée or protein combo. Ignored for plated service. */
  entree: string | null;
  /** Plated: one or more entrées, each with its own guest count. Ignored for buffet service. */
  platedEntrees: string[];
  /** Included with dinner: one salad, two sides. */
  salad: string | null;
  sides: string[];
  desserts: string[];
  /** Quantities staff changed by hand, by line id. Every other line uses the guest count. */
  quantities: Record<string, number>;
};

export const emptyMfcoSelections: MfcoSelections = {
  service: "buffet",
  platedSalad: false,
  appetizers: [],
  stations: [],
  entree: null,
  platedEntrees: [],
  salad: null,
  sides: [],
  desserts: [],
  quantities: {},
};

export type MfcoSection = "dinner" | "appetizers" | "stations" | "desserts";

/** Section order on the estimate PDF: appetizers first, then dinner, then desserts. */
export const mfcoPdfSectionOrder: MfcoSection[] = ["appetizers", "stations", "dinner", "desserts"];

export type MfcoLine = {
  id: string;
  section: MfcoSection;
  label: string;
  /** Cents per person, or per piece for cupcakes. */
  unitPrice: number;
  unit: "person" | "each";
  quantity: number;
  /** Cents. */
  amount: number;
};

/** All in cents. `total` is `subtotal` plus `tax`; `perGuest` is `total` (with tax) per guest. */
export type MfcoQuote = { lines: MfcoLine[]; subtotal: number; tax: number; total: number; perGuest: number };

const entrees = entreeGroups.flatMap((group) => group.items);
const byId = (items: MenuItem[], id: string) => items.find((item) => item.id === id);
const cents = (dollars: number) => Math.round(dollars * 100);

export const mfcoLineIds = {
  entree: "entree",
  plated: "plated-service",
  platedSalad: "plated-salad",
} as const;

/** Line id of one entrée on a plated menu, e.g. "entree:short-rib". */
export const platedEntreeLineId = (id: string) => `entree:${id}`;

/** The entrées the menu has for its service style. */
export function chosenEntrees(selections: MfcoSelections): string[] {
  if (selections.service === "plated") return selections.platedEntrees;
  return selections.entree ? [selections.entree] : [];
}

/**
 * Guest counts for a plated menu's entrées, by entrée id. Counts staff typed are kept;
 * the guests left over are split evenly among the other entrées (any remainder going to
 * the first ones), so with no changes the counts add up to the guest count.
 */
export function platedEntreeCounts(guests: number, selections: MfcoSelections): Record<string, number> {
  const counts: Record<string, number> = {};
  const open: string[] = [];
  let typed = 0;
  for (const id of selections.platedEntrees) {
    const quantity = selections.quantities[platedEntreeLineId(id)];
    if (quantity === undefined) open.push(id);
    else {
      counts[id] = quantity;
      if (Number.isFinite(quantity)) typed += quantity;
    }
  }
  const left = Number.isFinite(guests) ? Math.max(0, guests - typed) : 0;
  open.forEach((id, i) => {
    counts[id] = Math.floor(left / open.length) + (i < left % open.length ? 1 : 0);
  });
  return counts;
}

/** Problems with a menu; empty when it can be priced. */
export function validateMfco(guests: number, selections: MfcoSelections): string[] {
  const errors: string[] = [];
  if (!Number.isInteger(guests) || guests < 1 || guests > MFCO_MAX_GUESTS) errors.push(`Enter a guest count from 1 to ${MFCO_MAX_GUESTS}.`);
  const unknown = (ids: string[], items: MenuItem[]) => ids.some((id) => !byId(items, id)) || new Set(ids).size !== ids.length;
  if (
    unknown(selections.appetizers, passedAppetizers) ||
    unknown(selections.stations, enhancements) ||
    unknown(selections.desserts, desserts) ||
    unknown(selections.sides, sides) ||
    (selections.entree !== null && !byId(entrees, selections.entree)) ||
    unknown(selections.platedEntrees, entrees) ||
    (selections.salad !== null && !byId(salads, selections.salad))
  ) {
    errors.push("Something on this menu isn't on the MF+Co. menu any more. Reload the page and try again.");
  }
  if (selections.sides.length > SIDES_TO_CHOOSE) errors.push(`Choose up to ${SIDES_TO_CHOOSE} sides.`);
  if (Object.values(selections.quantities).some((q) => !Number.isInteger(q) || q < 0 || q > MFCO_MAX_QUANTITY)) {
    errors.push(`Quantities must be whole numbers from 0 to ${MFCO_MAX_QUANTITY}.`);
  }
  return errors;
}

/**
 * Prices the menu. Each line's quantity is the guest count unless staff changed it,
 * except a plated menu's entrées, which share the guest count (see platedEntreeCounts).
 * Order: dinner (entrée and service upgrades), passed appetizers, stations, desserts.
 */
export function priceMfco(guests: number, selections: MfcoSelections): MfcoQuote {
  const lines: MfcoLine[] = [];
  const add = (id: string, section: MfcoSection, label: string, price: number, unit: MfcoLine["unit"] = "person") => {
    const quantity = selections.quantities[id] ?? guests;
    const unitPrice = cents(price);
    lines.push({ id, section, label, unitPrice, unit, quantity, amount: unitPrice * quantity });
  };

  if (selections.service === "plated") {
    const counts = platedEntreeCounts(guests, selections);
    for (const id of selections.platedEntrees) {
      const item = byId(entrees, id)!;
      const unitPrice = cents(item.price);
      lines.push({ id: platedEntreeLineId(id), section: "dinner", label: item.name, unitPrice, unit: "person", quantity: counts[id], amount: unitPrice * counts[id] });
    }
  } else {
    const entree = selections.entree ? byId(entrees, selections.entree) : undefined;
    if (entree) add(mfcoLineIds.entree, "dinner", entree.name, entree.price);
  }
  if (selections.service === "plated") add(mfcoLineIds.plated, "dinner", "Plated dinner service", mfcoService.platedUpgrade);
  if (selections.platedSalad) add(mfcoLineIds.platedSalad, "dinner", "Plated salad", mfcoService.platedSaladUpgrade);

  for (const id of selections.appetizers) {
    const item = byId(passedAppetizers, id)!;
    add(id, "appetizers", item.name, item.price);
  }
  for (const id of selections.stations) {
    const item = byId(enhancements, id)!;
    add(id, "stations", item.name, item.price);
  }
  for (const item of desserts) {
    if (selections.desserts.includes(item.id)) add(item.id, "desserts", item.name, item.price, item.unit);
  }

  const subtotal = lines.reduce((sum, line) => sum + line.amount, 0);
  // Rounded half up to the cent.
  const tax = Math.floor((subtotal * MFCO_TAX_PERCENT + 50) / 100);
  const total = subtotal + tax;
  return { lines, subtotal, tax, total, perGuest: guests > 0 ? Math.round(total / guests) : 0 };
}

/** The service line on the estimate, e.g. "Plated, with a plated salad". */
export function mfcoServiceLabel(selections: Pick<MfcoSelections, "service" | "platedSalad">): string {
  const service = selections.service === "plated" ? "Plated" : "Buffet";
  return selections.platedSalad ? `${service}, with a plated salad` : service;
}

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });

/** 1545050 → "$15,450.50". */
export function formatCents(amount: number): string {
  return dollars.format(amount / 100);
}

/** "$6.50 × 150 guests" or "$5.00 × 150 cupcakes". */
export function mfcoLineDetail(line: Pick<MfcoLine, "unitPrice" | "unit" | "quantity" | "id">): string {
  const noun = line.unit === "each" ? (line.id === "cupcakes" ? "cupcakes" : "pieces") : "guests";
  return `${formatCents(line.unitPrice)} × ${line.quantity} ${line.quantity === 1 ? noun.replace(/s$/, "") : noun}`;
}
