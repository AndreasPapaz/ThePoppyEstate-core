"use client";

import { useActionState, useEffect, useState } from "react";
import { createStaffQuote, type StaffQuoteState } from "@/app/admin/quote/actions";
import { todayInVenueTimeZone } from "@/app/contact/schema";
import { eventTypes, STAFF_QUOTE_VALID_DAYS, staffBarAddOns, type BarPackageId, type EventType } from "@/content/pricing";
import { addDays, formatLongDate } from "@/lib/quote/dates";
import {
  emptySelections,
  emptyStaffAddOns,
  formatMoney,
  pourPrice,
  priceQuote,
  staffAddOnAvailability,
  validateDiscount,
  validateEvent,
  validateStaffAddOns,
  type QuoteSelections,
  type StaffAddOns,
  type VenueDiscount,
} from "@/lib/quote/pricing";
import { useClientValue } from "./FormBotFields";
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

function downloadPdf(base64: string, filename: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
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
  const quote =
    started && eventErrors.length === 0 ? priceQuote({ ...draft, eventType: eventType as EventType }, selections, discount, staffAddOns) : null;
  const ready = quote !== null && selections.barPackage !== null && !discountError && addOnErrors.length === 0;
  const update = (changes: Partial<QuoteSelections>) => setSelections((current) => ({ ...current, ...changes }));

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
              onChange={(e) => setEventType(e.target.value as EventType)}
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
              onChange={(e) => setEventDate(e.target.value)}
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
