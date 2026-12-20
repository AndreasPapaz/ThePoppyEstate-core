"use client";

import { useState, useTransition } from "react";
import { createMfcoQuotePdf, type MfcoPdfResult } from "@/app/admin/mfco/actions";
import {
  desserts,
  enhancements,
  entreeGroups,
  mfcoService,
  PASSED_APPETIZER_GUIDE,
  passedAppetizers,
  salads,
  sides,
  SIDES_TO_CHOOSE,
  type MenuItem,
} from "@/content/mfco";
import {
  emptyMfcoSelections,
  formatCents,
  MFCO_MAX_GUESTS,
  MFCO_MAX_QUANTITY,
  MFCO_TAX_PERCENT,
  mfcoLineDetail,
  mfcoLineIds,
  platedEntreeLineId,
  chosenEntrees,
  priceMfco,
  validateMfco,
  type MfcoLine,
  type MfcoSection,
  type MfcoSelections,
  type ServiceStyle,
} from "@/lib/mfco/pricing";
import { downloadPdf } from "./downloadPdf";
import { fieldInput, fieldLabel, optionCard, optionLabel, optionPrice, sectionHint, sectionTitle } from "./QuoteParts";

const button =
  "w-full rounded-full px-6 py-3 text-label-medium font-dm-sans transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
const qtyInput =
  "w-20 rounded-md border border-gray/30 bg-white px-2 py-1 text-body-extra-small font-dm-sans text-ground focus:outline-none focus:border-burgundy";

const perPerson = (price: number) => `${formatCents(Math.round(price * 100))}/pp`;
const tags = (item: MenuItem) => (item.tags ? <span className="text-label-small font-dm-sans text-gray"> ({item.tags})</span> : null);

const sectionNames: Record<MfcoSection, string> = {
  dinner: "Dinner",
  appetizers: "Passed appetizers",
  stations: "Stationary appetizers",
  desserts: "Desserts",
};

/**
 * Quantity for a chosen line. It shows the guest count until staff type their own number,
 * then keeps that number (with a link back to the guest count). A plated menu's entrées
 * share the guest count instead, so their link goes back to an even split.
 */
function Quantity({
  line,
  guests,
  onChange,
  custom = line?.quantity !== guests,
  resetLabel = `Use guest count (${guests})`,
}: {
  line: MfcoLine | undefined;
  guests: number;
  onChange: (quantity: number | null) => void;
  custom?: boolean;
  resetLabel?: string;
}) {
  if (!line) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 pl-7 text-label-small font-dm-sans text-gray">
      <label className="flex items-center gap-2">
        {line.unit === "each" ? "How many" : "Guests"}
        <input
          type="number"
          min={0}
          max={MFCO_MAX_QUANTITY}
          inputMode="numeric"
          value={Number.isFinite(line.quantity) ? line.quantity : ""}
          onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
          className={qtyInput}
        />
      </label>
      <span>
        × {formatCents(line.unitPrice)} = <span className="text-burgundy">{Number.isFinite(line.amount) ? formatCents(line.amount) : "—"}</span>
      </span>
      {custom && (
        <button type="button" onClick={() => onChange(null)} className="underline underline-offset-2 hover:text-burgundy cursor-pointer">
          {resetLabel}
        </button>
      )}
    </div>
  );
}

/** The staff MF+Co. catering quote: enter the guest count once, and every item is priced for that many guests. */
export function MfcoQuoteBuilder() {
  const [guestText, setGuestText] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [preparedFor, setPreparedFor] = useState("");
  const [selections, setSelections] = useState<MfcoSelections>(emptyMfcoSelections);
  const [result, setResult] = useState<MfcoPdfResult | null>(null);
  const [pending, startTransition] = useTransition();

  const guests = guestText === "" ? NaN : Number(guestText);
  const guestsOk = Number.isInteger(guests) && guests >= 1 && guests <= MFCO_MAX_GUESTS;
  const errors = guestsOk ? validateMfco(guests, selections) : [];
  const quote = guestsOk ? priceMfco(guests, selections) : null;
  const lineById = new Map(quote?.lines.map((line) => [line.id, line]));
  const hasEntree = chosenEntrees(selections).length > 0;
  const ready = quote !== null && errors.length === 0 && hasEntree;
  const plated = selections.service === "plated";
  const platedEntreeGuests = plated
    ? selections.platedEntrees.reduce((sum, id) => sum + (lineById.get(platedEntreeLineId(id))?.quantity ?? 0), 0)
    : 0;

  const update = (changes: Partial<MfcoSelections>) => {
    setResult(null);
    setSelections((current) => ({ ...current, ...changes }));
  };
  /** Switching service keeps the chosen entrée: buffet's one becomes plated's first, and back. */
  const setService = (service: ServiceStyle) => {
    setResult(null);
    setSelections((current) => {
      if (current.service === service) return current;
      const quantities = Object.fromEntries(Object.entries(current.quantities).filter(([id]) => !id.startsWith("entree")));
      return service === "plated"
        ? { ...current, service, quantities, platedEntrees: current.entree ? [current.entree] : [], entree: null }
        : { ...current, service, quantities, entree: current.platedEntrees[0] ?? null, platedEntrees: [] };
    });
  };
  const togglePlatedEntree = (id: string, on: boolean) => {
    setResult(null);
    setSelections((current) => {
      const quantities = { ...current.quantities };
      if (!on) delete quantities[platedEntreeLineId(id)];
      return { ...current, quantities, platedEntrees: on ? [...current.platedEntrees, id] : current.platedEntrees.filter((x) => x !== id) };
    });
  };
  const toggle = (list: "appetizers" | "stations" | "desserts" | "sides", id: string, on: boolean) =>
    setSelections((current) => {
      const quantities = { ...current.quantities };
      if (!on) delete quantities[id];
      return { ...current, quantities, [list]: on ? [...current[list], id] : current[list].filter((x) => x !== id) };
    });
  const setQuantity = (id: string) => (quantity: number | null) =>
    setSelections((current) => {
      const quantities = { ...current.quantities };
      if (quantity === null) delete quantities[id];
      else quantities[id] = quantity;
      return { ...current, quantities };
    });
  const quantityFor = (id: string) => (guestsOk ? <Quantity line={lineById.get(id)} guests={guests} onChange={setQuantity(id)} /> : null);

  /** The plated salad upgrade, shown under whichever service is chosen. */
  const platedSaladOption = (
    <div className={`${optionCard} ml-7`}>
      <div className="w-full">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={selections.platedSalad}
            onChange={(e) => update({ platedSalad: e.target.checked })}
            className="mt-1.5 accent-burgundy"
          />
          <span className={optionLabel}>Plated salad</span>
          <span className={optionPrice}>+{perPerson(mfcoService.platedSaladUpgrade)}</span>
        </label>
        {quantityFor(mfcoLineIds.platedSalad)}
      </div>
    </div>
  );

  const checklist = (list: "appetizers" | "stations" | "desserts", items: (MenuItem & { unit?: "person" | "each" })[]) => (
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item.id} className={optionCard}>
          <div className="w-full">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={selections[list].includes(item.id)}
                onChange={(e) => toggle(list, item.id, e.target.checked)}
                className="mt-1.5 accent-burgundy"
              />
              <span className={optionLabel}>
                {item.name}
                {tags(item)}
              </span>
              <span className={optionPrice}>{item.unit === "each" ? `${formatCents(item.price * 100)} each` : perPerson(item.price)}</span>
            </label>
            {quantityFor(item.id)}
          </div>
        </div>
      ))}
    </div>
  );

  const download = () => {
    startTransition(async () => {
      const response = await createMfcoQuotePdf({ guests, eventDate, preparedFor, selections });
      setResult(response);
      if (response.status === "success") downloadPdf(response.pdf, response.filename);
    });
  };

  const appetizerPerPerson = passedAppetizers.filter((a) => selections.appetizers.includes(a.id)).reduce((sum, a) => sum + a.price, 0);

  return (
    <div className="space-y-10">
      <fieldset className="rounded-md border border-gray/30 bg-white p-5 sm:p-6">
        <legend className="px-2 text-label-big font-dm-sans font-semibold uppercase tracking-wide text-bark">Event</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <label>
            <span className={fieldLabel}>Guest count</span>
            <input
              type="number"
              min={1}
              max={MFCO_MAX_GUESTS}
              inputMode="numeric"
              value={guestText}
              onChange={(e) => setGuestText(e.target.value)}
              placeholder="e.g. 150"
              className={fieldInput}
            />
          </label>
          <label>
            <span className={fieldLabel}>Event date (optional)</span>
            <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className={fieldInput} />
          </label>
          <label>
            <span className={fieldLabel}>Prepared for (optional)</span>
            <input value={preparedFor} maxLength={100} onChange={(e) => setPreparedFor(e.target.value)} placeholder="Names" className={fieldInput} />
          </label>
        </div>
        {guestText !== "" && !guestsOk && (
          <p role="alert" className="mt-3 text-body-extra-small font-dm-sans text-burgundy">
            Enter a guest count from 1 to {MFCO_MAX_GUESTS}.
          </p>
        )}
      </fieldset>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-10">
          <fieldset>
            <legend className={sectionTitle}>Service</legend>
            <p className={sectionHint}>Linens, flatware, plates, glassware, staffing, bread + butter and a cutting cake are included.</p>
            <div className="space-y-2">
              <label className={optionCard}>
                <input type="radio" name="service" checked={selections.service === "buffet"} onChange={() => setService("buffet")} className="mt-1.5 accent-burgundy" />
                <span className={optionLabel}>Buffet (Tablescape)</span>
                <span className={optionPrice}>Included</span>
              </label>
              {selections.service === "buffet" && platedSaladOption}
              <div className={optionCard}>
                <div className="w-full">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input type="radio" name="service" checked={selections.service === "plated"} onChange={() => setService("plated")} className="mt-1.5 accent-burgundy" />
                    <span className={optionLabel}>Plated dinner</span>
                    <span className={optionPrice}>+{perPerson(mfcoService.platedUpgrade)}</span>
                  </label>
                  {quantityFor(mfcoLineIds.plated)}
                </div>
              </div>
              {plated && platedSaladOption}
            </div>
          </fieldset>

          <fieldset>
            <legend className={sectionTitle}>Passed appetizers</legend>
            <p className={sectionHint}>
              {PASSED_APPETIZER_GUIDE}
              {selections.appetizers.length > 0 && ` Chosen: ${selections.appetizers.length}, ${perPerson(appetizerPerPerson)}.`}
            </p>
            {checklist("appetizers", passedAppetizers)}
          </fieldset>

          <fieldset>
            <legend className={sectionTitle}>Stationary appetizers</legend>
            {checklist("stations", enhancements)}
          </fieldset>

          <fieldset>
            <legend className={sectionTitle}>Entrée</legend>
            <p className={sectionHint}>
              {plated
                ? "Plated: choose one or more, then set how many guests get each. Guests you don't assign are split evenly."
                : "Per person, with one salad and two sides."}
            </p>
            {plated && guestsOk && selections.platedEntrees.length > 0 && Number.isFinite(platedEntreeGuests) && platedEntreeGuests !== guests && (
              <p role="status" className="-mt-2 mb-4 text-body-extra-small font-dm-sans text-burgundy">
                The entrée counts add up to {platedEntreeGuests} of {guests} guests.
              </p>
            )}
            <div className="space-y-6">
              {entreeGroups.map((group) => (
                <div key={group.id} className="space-y-2">
                  <p className="text-label-small font-dm-sans uppercase tracking-wide text-gray">{group.label}</p>
                  {group.items.map((item) => (
                    <div key={item.id} className={optionCard}>
                      <div className="w-full">
                        <label className="flex cursor-pointer items-start gap-3">
                          {plated ? (
                            <input
                              type="checkbox"
                              checked={selections.platedEntrees.includes(item.id)}
                              onChange={(e) => togglePlatedEntree(item.id, e.target.checked)}
                              className="mt-1.5 accent-burgundy"
                            />
                          ) : (
                            <input
                              type="radio"
                              name="entree"
                              checked={selections.entree === item.id}
                              onChange={() => update({ entree: item.id })}
                              className="mt-1.5 accent-burgundy"
                            />
                          )}
                          <span className={optionLabel}>
                            {item.name}
                            {tags(item)}
                          </span>
                          <span className={optionPrice}>{perPerson(item.price)}</span>
                        </label>
                        {plated
                          ? selections.platedEntrees.includes(item.id) &&
                            guestsOk && (
                              <Quantity
                                line={lineById.get(platedEntreeLineId(item.id))}
                                guests={guests}
                                onChange={setQuantity(platedEntreeLineId(item.id))}
                                custom={platedEntreeLineId(item.id) in selections.quantities}
                                resetLabel="Split evenly"
                              />
                            )
                          : selections.entree === item.id && quantityFor(mfcoLineIds.entree)}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className={sectionTitle}>Salad</legend>
            <p className={sectionHint}>Choose one. Included.</p>
            <div className="space-y-2">
              {salads.map((item) => (
                <label key={item.id} className={optionCard}>
                  <input type="radio" name="salad" checked={selections.salad === item.id} onChange={() => update({ salad: item.id })} className="mt-1.5 accent-burgundy" />
                  <span className={optionLabel}>
                    {item.name}
                    {tags(item)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className={sectionTitle}>Sides</legend>
            <p className={sectionHint}>Choose {SIDES_TO_CHOOSE}. Included.</p>
            <div className="space-y-2">
              {sides.map((item) => {
                const checked = selections.sides.includes(item.id);
                const full = !checked && selections.sides.length >= SIDES_TO_CHOOSE;
                return (
                  <label key={item.id} className={`${optionCard} ${full ? "opacity-50" : ""}`}>
                    <input type="checkbox" checked={checked} disabled={full} onChange={(e) => toggle("sides", item.id, e.target.checked)} className="mt-1.5 accent-burgundy" />
                    <span className={optionLabel}>
                      {item.name}
                      {tags(item)}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className={sectionTitle}>Desserts</legend>
            <p className={sectionHint}>A 6” cutting cake for the couple is included.</p>
            {checklist("desserts", desserts)}
          </fieldset>
        </div>

        <aside className="self-start rounded-md border border-gray/30 bg-white p-5 font-dm-sans lg:sticky lg:top-8">
          <h3 className="mb-4 text-label-big font-semibold uppercase tracking-wide text-bark">Estimate</h3>
          {quote === null ? (
            <p className="text-body-extra-small text-gray">Enter the guest count above to see the estimate.</p>
          ) : quote.lines.length === 0 ? (
            <p className="text-body-extra-small text-gray">Choose menu items to see the estimate.</p>
          ) : (
            <>
              {(Object.keys(sectionNames) as MfcoSection[]).map((section) => {
                const lines = quote.lines.filter((l) => l.section === section);
                if (lines.length === 0) return null;
                return (
                  <div key={section} className="mb-4">
                    <p className="mb-2 text-label-small uppercase tracking-wide text-gray">{sectionNames[section]}</p>
                    <ul className="space-y-2">
                      {lines.map((line) => (
                        <li key={line.id} className="flex items-baseline justify-between gap-4 text-body-extra-small text-ground">
                          <span>
                            {line.label}
                            <span className="block text-label-small text-gray">{mfcoLineDetail(line)}</span>
                          </span>
                          <span className="shrink-0 tabular-nums">{Number.isFinite(line.amount) ? formatCents(line.amount) : "—"}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
              <dl className="space-y-2 border-t border-gray/30 pt-4">
                <div className="flex items-baseline justify-between gap-4 text-label-medium text-ground">
                  <dt>Subtotal</dt>
                  <dd className="tabular-nums">{errors.length === 0 ? formatCents(quote.subtotal) : "—"}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 text-label-medium text-ground">
                  <dt>Tax ({MFCO_TAX_PERCENT}%)</dt>
                  <dd className="tabular-nums">{errors.length === 0 ? formatCents(quote.tax) : "—"}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 text-label-big font-semibold text-burgundy">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{errors.length === 0 ? formatCents(quote.total) : "—"}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 text-label-medium text-ground">
                  <dt>Per guest</dt>
                  <dd className="tabular-nums">{errors.length === 0 ? formatCents(quote.perGuest) : "—"}</dd>
                </div>
              </dl>
            </>
          )}
          {errors.length > 0 && (
            <p role="alert" className="mt-3 text-body-extra-small text-burgundy">
              {errors.join(" ")}
            </p>
          )}

          <div className="mt-6">
            <button type="button" onClick={download} disabled={pending || !ready} className={`${button} bg-burgundy text-white hover:bg-pink hover:text-burgundy`}>
              {pending ? "Working…" : "Download PDF"}
            </button>
            {quote !== null && !hasEntree && <p className="mt-2 text-center text-label-small text-gray">Choose an entrée to download the PDF.</p>}
          </div>
          <div role="status" className="mt-3 text-center text-body-extra-small">
            {result?.status === "success" && <p className="text-burgundy">Downloaded {result.filename}.</p>}
            {result?.status === "error" && <p className="text-burgundy">{result.message}</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
