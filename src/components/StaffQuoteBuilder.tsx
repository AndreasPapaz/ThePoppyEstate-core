"use client";

import { useActionState, useEffect, useState } from "react";
import { createStaffQuote, type StaffQuoteState } from "@/app/admin/quote/actions";
import { todayInVenueTimeZone } from "@/app/contact/schema";
import { eventTypes, HOLIDAY_FEE, OUTSIDE_CATERING_FEE, STAFF_QUOTE_VALID_DAYS, staffBarAddOns, type BarPackageId, type EventType } from "@/content/pricing";
import { addDays, formatLongDate } from "@/lib/quote/dates";
import {
  emptySelections,
  emptyStaffAddOns,
  formatMoney,
  pourPrice,
  priceQuote,
  staffAddOnAvailability,
  MAX_ADDITION_DESCRIPTION,
  MAX_ADDITIONS,
  validateAdditions,
  validateDiscount,
  validateEvent,
  validateStaffAddOns,
  type CustomAddition,
  type QuoteSelections,
  type StaffAddOns,
  type VenueDiscount,
} from "@/lib/quote/pricing";
import { useClientValue } from "./FormBotFields";
import { downloadPdf } from "./downloadPdf";
import { submitWithoutReset } from "./submitWithoutReset";
import { EstimateSummary, fieldInput, fieldLabel, optionCard, optionLabel, optionPrice, QuoteOptions, sectionHint, sectionTitle } from "./QuoteParts";

const initialState: StaffQuoteState = { status: "idle" };
const button =
  "w-full rounded-full px-6 py-3 text-label-medium font-dm-sans transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";

/** Same reading as the server: "$500", "10%", "1,000" all work; blank means no discount. */
function parseDiscount(kind: VenueDiscount["kind"], text: string): { discount: VenueDiscount | null; error: string | null } {
  const cleaned = text.trim().replace(/[$,%\s]/g, "");
  if (cleaned === "") return { discount: null, error: null };
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return { discount: null, error: "Enter the discount as a number, like 500 or 10." };
  const discount: VenueDiscount = { kind, value: Number(cleaned) };
  const errors = validateDiscount(discount);
  return errors.length > 0 ? { discount: null, error: errors.join(" ") } : { discount, error: null };
}

const FULL_BAR_ONLY = "With Beer, Wine + Liquor only";
const countInput =
  "w-20 rounded-md border border-gray/30 bg-white px-2 py-1 text-body-extra-small font-dm-sans text-ground focus:outline-none focus:border-burgundy disabled:opacity-50";

/** The bar add-ons only staff can quote. Ones the package or event type don't allow are shown disabled, with why. */
function StaffAddOnOptions({
  eventType,
  barPackage,
  addOns,
  update,
}: {
  eventType: EventType;
  barPackage: BarPackageId | null;
  addOns: StaffAddOns;
  update: (changes: Partial<StaffAddOns>) => void;
}) {
  const allowed = staffAddOnAvailability(eventType, barPackage);
  const { specialtyCocktail, customCocktail, premiumLiquor, dinnerWine, champagneToast, customBeer } = staffBarAddOns;
  const disabledCard = (enabled: boolean) => (enabled ? optionCard : `${optionCard} opacity-50 cursor-not-allowed`);
  const toggle = (name: "specialtyCocktail" | "customCocktail" | "dinnerWine" | "champagneToast", label: string, price: string, note: string | null, enabled: boolean) => (
    <label className={disabledCard(enabled)}>
      <input
        type="checkbox"
        name={name}
        disabled={!enabled}
        checked={enabled && addOns[name]}
        onChange={(e) => update({ [name]: e.target.checked })}
        className="mt-1.5 accent-burgundy"
      />
      <span>
        <span className={`block ${optionLabel}`}>{label}</span>
        {note && <span className="block text-body-extra-small font-dm-sans text-gray">{note}</span>}
      </span>
      <span className={optionPrice}>{price}</span>
    </label>
  );
  const pour = (item: "dinnerWine" | "champagneToast") => (barPackage ? `${formatMoney(pourPrice(item, barPackage))} pp` : "—");

  return (
    <fieldset>
      <legend className={sectionTitle}>Staff add-ons</legend>
      <p className={sectionHint}>Only offered here. Taxed as alcohol, and they count toward the bar minimum.</p>
      <div className="space-y-3">
        {toggle("specialtyCocktail", specialtyCocktail.label, `${formatMoney(specialtyCocktail.perGuest)} pp`, FULL_BAR_ONLY, allowed.specialtyCocktail)}
        {toggle("customCocktail", customCocktail.label, `${formatMoney(customCocktail.perGuest)} pp`, FULL_BAR_ONLY, allowed.customCocktail)}
        <div className={`flex items-center gap-3 rounded-md border border-gray/30 bg-white px-4 py-3 ${allowed.premiumLiquor ? "" : "opacity-50"}`}>
          <label htmlFor="staff-premiumLiquors" className="flex-1">
            <span className={`block ${optionLabel}`}>{premiumLiquor.label}</span>
            <span className="block text-body-extra-small font-dm-sans text-gray">Number of premium liquors. {FULL_BAR_ONLY}</span>
          </label>
          <input
            id="staff-premiumLiquors"
            name="premiumLiquors"
            type="number"
            min={0}
            max={premiumLiquor.maxLiquors}
            disabled={!allowed.premiumLiquor}
            value={allowed.premiumLiquor && addOns.premiumLiquors > 0 ? addOns.premiumLiquors : ""}
            placeholder="0"
            onChange={(e) => update({ premiumLiquors: e.target.value === "" ? 0 : Number(e.target.value) })}
            className={countInput}
          />
          <span className={optionPrice}>{formatMoney(premiumLiquor.perGuestPerLiquor)} pp / liquor</span>
        </div>
        {toggle("dinnerWine", dinnerWine.label, pour("dinnerWine"), barPackage ? null : "Choose a bar package first", allowed.dinnerWine)}
        {toggle("champagneToast", champagneToast.label, pour("champagneToast"), barPackage ? null : "Choose a bar package first", allowed.champagneToast)}
        <div className={`flex items-center gap-3 rounded-md border border-gray/30 bg-white px-4 py-3 ${allowed.customBeer ? "" : "opacity-50"}`}>
          <label htmlFor="staff-customBeers" className="flex-1">
            <span className={`block ${optionLabel}`}>{customBeer.label}</span>
            <span className="block text-body-extra-small font-dm-sans text-gray">
              {allowed.customBeer
                ? `Custom signature beer from a local craft brewery. Number of beers, ${customBeer.minimum} minimum.`
                : "Weddings only"}
            </span>
          </label>
          <input
            id="staff-customBeers"
            name="customBeers"
            type="number"
            min={0}
            max={customBeer.maximum}
            disabled={!allowed.customBeer}
            value={allowed.customBeer && addOns.customBeers > 0 ? addOns.customBeers : ""}
            placeholder="0"
            onChange={(e) => update({ customBeers: e.target.value === "" ? 0 : Number(e.target.value) })}
            className={countInput}
          />
          <span className={optionPrice}>{formatMoney(customBeer.perBeer)} / beer</span>
        </div>
      </div>
    </fieldset>
  );
}

type AdditionRow = { key: number; category: CustomAddition["category"]; description: string; priceText: string; basis: CustomAddition["basis"] };

/** Same reading as the server: "$1,250.50" works; anything else is NaN. */
function rowToAddition(row: AdditionRow): CustomAddition {
  const text = row.priceText.trim().replace(/[$,\s]/g, "");
  return {
    category: row.category,
    description: row.description.trim(),
    price: /^\d+(\.\d{1,2})?$/.test(text) ? Number(text) : NaN,
    basis: row.basis,
  };
}

const rowInput =
  "rounded-md border border-gray/30 bg-white px-2 py-2 text-body-extra-small font-dm-sans text-ground focus:outline-none focus:border-burgundy";

/** Free-form lines staff add with "+": Alcohol (taxed, counts toward the bar minimum) or Misc. */
function AdditionsEditor({
  rows,
  guests,
  onChange,
}: {
  rows: AdditionRow[];
  guests: number | null;
  onChange: (rows: AdditionRow[]) => void;
}) {
  const nextKey = () => Math.max(0, ...rows.map((r) => r.key)) + 1;
  const add = () => onChange([...rows, { key: nextKey(), category: "misc", description: "", priceText: "", basis: "flat" }]);
  const change = (key: number, changes: Partial<AdditionRow>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...changes } : r)));
  const remove = (key: number) => onChange(rows.filter((r) => r.key !== key));

  return (
    <fieldset>
      <legend className={sectionTitle}>Additions</legend>
      <p className={sectionHint}>Anything else for this quote. Alcohol is taxed and counts toward the bar minimum; Misc. is neither.</p>
      <div className="space-y-3">
        {rows.map((row, i) => {
          const item = rowToAddition(row);
          const lineTotal =
            Number.isFinite(item.price) && (row.basis === "flat" || guests !== null)
              ? Math.round(row.basis === "perGuest" ? item.price * (guests ?? 0) : item.price)
              : null;
          return (
            <div key={row.key} className="rounded-md border border-gray/30 bg-white p-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-[8rem_minmax(0,1fr)_7rem_8rem_auto] sm:items-center">
                <select
                  aria-label={`Item ${i + 1} category`}
                  name="additionCategory"
                  value={row.category}
                  onChange={(e) => change(row.key, { category: e.target.value as AdditionRow["category"] })}
                  className={rowInput}
                >
                  <option value="alcohol">Alcohol</option>
                  <option value="misc">Misc.</option>
                </select>
                <input
                  aria-label={`Item ${i + 1} description`}
                  name="additionDescription"
                  placeholder="Description"
                  maxLength={MAX_ADDITION_DESCRIPTION}
                  value={row.description}
                  onChange={(e) => change(row.key, { description: e.target.value })}
                  className={`${rowInput} col-span-2 sm:col-span-1`}
                />
                <input
                  aria-label={`Item ${i + 1} price`}
                  name="additionPrice"
                  inputMode="decimal"
                  placeholder="Price"
                  value={row.priceText}
                  onChange={(e) => change(row.key, { priceText: e.target.value })}
                  className={rowInput}
                />
                <select
                  aria-label={`Item ${i + 1} pricing`}
                  name="additionBasis"
                  value={row.basis}
                  onChange={(e) => change(row.key, { basis: e.target.value as AdditionRow["basis"] })}
                  className={rowInput}
                >
                  <option value="perGuest">Per guest</option>
                  <option value="flat">Flat fee</option>
                </select>
                <button
                  type="button"
                  onClick={() => remove(row.key)}
                  aria-label={`Remove item ${i + 1}`}
                  className="justify-self-end rounded-full px-3 py-1 text-label-medium font-dm-sans text-burgundy hover:bg-pink cursor-pointer"
                >
                  ×
                </button>
              </div>
              {lineTotal !== null && (
                <p className="mt-2 text-right text-label-small font-dm-sans text-gray">
                  {row.basis === "perGuest" ? `× ${guests} guests = ` : ""}
                  <span className="text-burgundy">{formatMoney(lineTotal)}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>
      {rows.length < MAX_ADDITIONS && (
        <button
          type="button"
          onClick={add}
          className="mt-3 rounded-full border border-burgundy px-5 py-2 text-label-medium font-dm-sans text-burgundy transition-colors hover:bg-pink cursor-pointer"
        >
          + Add item
        </button>
      )}
    </fieldset>
  );
}

/**
 * The staff quote builder: event details up front, an optional client email,
 * and a discount on the venue rental and venue add-ons. Downloads the PDF or emails it to the client.
 */
export function StaffQuoteBuilder() {
  const [eventType, setEventType] = useState<EventType | "">("");
  const [eventDate, setEventDate] = useState("");
  const [guestText, setGuestText] = useState("");
  const [email, setEmail] = useState("");
  const [discountKind, setDiscountKind] = useState<VenueDiscount["kind"]>("amount");
  const [discountText, setDiscountText] = useState("");
  const [selections, setSelections] = useState<QuoteSelections>(emptySelections);
  const [staffAddOns, setStaffAddOns] = useState<StaffAddOns>(emptyStaffAddOns);
  const [additionRows, setAdditionRows] = useState<AdditionRow[]>([]);
  const [state, formAction, pending] = useActionState(createStaffQuote, initialState);
  const today = useClientValue(todayInVenueTimeZone);

  useEffect(() => {
    if (state.status === "success" && state.pdf) downloadPdf(state.pdf, state.filename);
  }, [state]);

  const draft = { eventType, eventDate, guestCount: guestText === "" ? NaN : Number(guestText) };
  const started = eventType !== "" && eventDate !== "" && guestText !== "";
  const eventErrors = today ? validateEvent(draft, today) : [];
  const { discount, error: discountError } = parseDiscount(discountKind, discountText);
  const addOnErrors = validateStaffAddOns(staffAddOns);
  // Rows left completely blank are ignored (the server skips them too).
  const additions = additionRows.filter((r) => r.description.trim() !== "" || r.priceText.trim() !== "").map(rowToAddition);
  const additionErrors = validateAdditions(additions);
  const quote =
    started && eventErrors.length === 0 ? priceQuote({ ...draft, eventType: eventType as EventType }, selections, discount, staffAddOns, additions) : null;
  const ready = quote !== null && selections.barPackage !== null && !discountError && addOnErrors.length === 0 && additionErrors.length === 0;
  const update = (changes: Partial<QuoteSelections>) => setSelections((current) => ({ ...current, ...changes }));
  // A new date or event type puts the holiday fee back on its default for that date.
  const resetHolidayFee = () => setStaffAddOns((current) => ({ ...current, holidayFee: null }));
  const holidayFeeOn = quote ? quote.lineItems.some((item) => item.id === "holiday-fee") : (staffAddOns.holidayFee ?? false);

  return (
    <form onSubmit={submitWithoutReset(formAction)} className="space-y-10">
      <fieldset className="rounded-md border border-gray/30 bg-white p-5 sm:p-6">
        <legend className="px-2 text-label-big font-dm-sans font-semibold uppercase tracking-wide text-bark">Event</legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="staff-eventType" className={fieldLabel}>
              Event type *
            </label>
            <select
              id="staff-eventType"
              name="eventType"
              required
              value={eventType}
              onChange={(e) => {
                setEventType(e.target.value as EventType);
                resetHolidayFee();
              }}
              className={fieldInput}
            >
              <option value="" disabled>
                Select
              </option>
              {eventTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="staff-eventDate" className={fieldLabel}>
              Date *
            </label>
            <input
              id="staff-eventDate"
              name="eventDate"
              type="date"
              required
              min={today}
              value={eventDate}
              onChange={(e) => {
                setEventDate(e.target.value);
                resetHolidayFee();
              }}
              className={fieldInput}
            />
          </div>
          <div>
            <label htmlFor="staff-guestCount" className={fieldLabel}>
              Guests *
            </label>
            <input
              id="staff-guestCount"
              name="guestCount"
              inputMode="numeric"
              required
              autoComplete="off"
              maxLength={4}
              value={guestText}
              onChange={(e) => setGuestText(e.target.value.replace(/\D/g, "").slice(0, 4))}
              className={fieldInput}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="staff-preparedFor" className={fieldLabel}>
              Prepared for (optional)
            </label>
            <input
              id="staff-preparedFor"
              name="preparedFor"
              type="text"
              autoComplete="off"
              maxLength={100}
              placeholder="e.g. Sam Rivera & Alex Chen"
              className={fieldInput}
            />
          </div>
          <div>
            <label htmlFor="staff-validThrough" className={fieldLabel}>
              Valid through (optional)
            </label>
            <input id="staff-validThrough" name="validThrough" type="date" min={today} className={fieldInput} />
            {today && (
              <p className="mt-1 text-label-small font-dm-sans text-gray">
                Blank = {formatLongDate(addDays(today, STAFF_QUOTE_VALID_DAYS))} ({STAFF_QUOTE_VALID_DAYS} days)
              </p>
            )}
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="staff-email" className={fieldLabel}>
              Client email (optional)
            </label>
            <input
              id="staff-email"
              name="email"
              type="email"
              autoComplete="off"
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={fieldInput}
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="staff-discountValue" className={fieldLabel}>
              Discount on venue rental, ceremony + early access (optional)
            </label>
            <div className="flex gap-2">
              <select
                aria-label="Discount type"
                name="discountKind"
                value={discountKind}
                onChange={(e) => setDiscountKind(e.target.value as VenueDiscount["kind"])}
                className={`${fieldInput.replace("w-full", "w-auto")} shrink-0`}
              >
                <option value="amount">$ off</option>
                <option value="percent">% off</option>
              </select>
              <input
                id="staff-discountValue"
                name="discountValue"
                inputMode="decimal"
                autoComplete="off"
                placeholder={discountKind === "percent" ? "e.g. 10" : "e.g. 500"}
                value={discountText}
                onChange={(e) => setDiscountText(e.target.value)}
                className={fieldInput}
              />
            </div>
            {discountError && <p className="mt-1 text-body-extra-small font-dm-sans text-burgundy">{discountError}</p>}
          </div>
        </div>
        {started && eventErrors.length > 0 && (
          <p role="alert" className="mt-3 text-body-extra-small font-dm-sans text-burgundy">
            {eventErrors.join(" ")}
          </p>
        )}
      </fieldset>

      {eventType === "" ? (
        <p className="text-center text-body-extra-small font-dm-sans text-gray">Choose an event type, date and guest count to start the quote.</p>
      ) : (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-10">
            <QuoteOptions eventType={eventType} quote={quote} selections={selections} update={update} />
            <fieldset>
              <legend className={sectionTitle}>Staff fees</legend>
              <input type="hidden" name="holidayFee" value={staffAddOns.holidayFee === null ? "" : staffAddOns.holidayFee ? "on" : "off"} />
              <label className={`${optionCard} mb-3`}>
                <input
                  type="checkbox"
                  checked={holidayFeeOn}
                  onChange={(e) => setStaffAddOns((current) => ({ ...current, holidayFee: e.target.checked }))}
                  className="mt-1.5 accent-burgundy"
                />
                <span>
                  <span className={`block ${optionLabel}`}>Holiday fee</span>
                  <span className="block text-body-extra-small font-dm-sans text-gray">
                    {quote?.venueRental.holiday
                      ? `${quote.venueRental.holiday}${quote.venueRental.holidayDay ? "" : " weekend"}. `
                      : "Not a holiday or holiday weekend. "}
                    {holidayFeeOn ? "Uncheck to waive it." : "Check to add it."} Not taxed or discounted.
                  </span>
                </span>
                <span className={optionPrice}>{formatMoney(HOLIDAY_FEE)}</span>
              </label>
              <label className={optionCard}>
                <input
                  type="checkbox"
                  name="outsideCatering"
                  checked={staffAddOns.outsideCatering}
                  onChange={(e) => setStaffAddOns((current) => ({ ...current, outsideCatering: e.target.checked }))}
                  className="mt-1.5 accent-burgundy"
                />
                <span>
                  <span className={`block ${optionLabel}`}>Outside catering</span>
                  <span className="block text-body-extra-small font-dm-sans text-gray">Flat fee when the couple brings their own caterer. Not taxed or discounted.</span>
                </span>
                <span className={optionPrice}>{formatMoney(OUTSIDE_CATERING_FEE)}</span>
              </label>
            </fieldset>
            <StaffAddOnOptions
              eventType={eventType}
              barPackage={selections.barPackage}
              addOns={staffAddOns}
              update={(changes) => setStaffAddOns((current) => ({ ...current, ...changes }))}
            />
            {addOnErrors.length > 0 && (
              <p role="alert" className="-mt-6 text-body-extra-small font-dm-sans text-burgundy">
                {addOnErrors.join(" ")}
              </p>
            )}
            <AdditionsEditor rows={additionRows} guests={Number.isFinite(draft.guestCount) ? draft.guestCount : null} onChange={setAdditionRows} />
            {additionErrors.length > 0 && (
              <p role="alert" className="-mt-6 text-body-extra-small font-dm-sans text-burgundy">
                {additionErrors.join(" ")}
              </p>
            )}
          </div>

          <aside className="self-start rounded-md border border-gray/30 bg-white p-5 font-dm-sans lg:sticky lg:top-8">
            <h3 className="mb-4 text-label-big font-semibold uppercase tracking-wide text-bark">Estimate</h3>
            <EstimateSummary quote={quote} selections={selections} emptyText="Enter the date and guest count above to see the estimate." />

            <div className="mt-6 space-y-3">
              <button type="submit" name="intent" value="download" disabled={pending || !ready} className={`${button} bg-burgundy text-white hover:bg-pink hover:text-burgundy`}>
                {pending ? "Working…" : "Download PDF"}
              </button>
              <button
                type="submit"
                name="intent"
                value="email"
                disabled={pending || !ready || email.trim() === ""}
                className={`${button} border border-burgundy text-burgundy hover:bg-pink`}
              >
                Email quote to client
              </button>
              {email.trim() === "" && <p className="text-center text-label-small text-gray">Add a client email to send it.</p>}
            </div>
            <div role="status" className="mt-3 text-center text-body-extra-small">
              {state.status === "success" && (
                <p className="text-burgundy">{state.email ? `Quote emailed to ${state.email}.` : `Downloaded ${state.filename}.`}</p>
              )}
              {state.status === "error" && <p className="text-burgundy">{state.message}</p>}
            </div>
          </aside>
        </div>
      )}
    </form>
  );
}
