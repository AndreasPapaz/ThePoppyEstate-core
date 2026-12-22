"use client";

/** The option pickers and estimate summary shared by the visitor and staff quote builders. */
import {
  barMinimums,
  barPackages,
  dayKindLabels,
  EXTRA_HOUR_RATE,
  HOLIDAY_FEE,
  isWedding,
  MAX_EXTRA_HOURS,
  rentalIncludesCopy,
  seasons,
  venueAddOns,
  type BarPackageId,
  type EventType,
} from "@/content/pricing";
import {
  formatMoney,
  type Quote,
  type QuoteSelections,
} from "@/lib/quote/pricing";

export const sectionTitle =
  "text-label-big font-dm-sans font-semibold tracking-wide uppercase text-bark mb-1";
export const sectionHint = "text-body-extra-small font-dm-sans text-gray mb-4";
export const optionCard =
  "flex items-start gap-3 rounded-md border border-gray/30 bg-white px-4 py-3 transition-colors cursor-pointer has-[:checked]:border-burgundy has-[:checked]:bg-pink/30";
export const optionLabel = "text-body-small font-seriff text-ground";
export const optionPrice =
  "ml-auto shrink-0 text-label-medium font-dm-sans text-burgundy";
export const fieldLabel =
  "block text-label-small font-dm-sans uppercase tracking-wide text-bark mb-1";
export const fieldInput =
  "w-full rounded-md border border-gray/30 bg-white px-3 py-2 text-body-extra-small font-dm-sans text-ground focus:outline-none focus:border-burgundy";

function TotalRow({
  label,
  amount,
  strong = false,
}: {
  label: string;
  amount: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`flex items-baseline justify-between gap-4 ${strong ? "text-label-big font-semibold text-burgundy" : "text-label-medium text-ground"}`}
    >
      <dt>{label}</dt>
      <dd className="tabular-nums">{amount}</dd>
    </div>
  );
}

/** Venue rental, add-ons or extra hours, and the bar package. Inputs are named for the quote form. */
export function QuoteOptions({
  eventType,
  quote,
  selections,
  update,
}: {
  eventType: EventType;
  quote: Quote | null;
  selections: QuoteSelections;
  update: (changes: Partial<QuoteSelections>) => void;
}) {
  const wedding = isWedding(eventType);
  return (
    <div className="space-y-10 min-w-0">
      <fieldset>
        <legend className={sectionTitle}>Venue rental</legend>
        <p className={sectionHint}>{rentalIncludesCopy(eventType, { holidayFee: !quote?.holidayFeeWaived })}</p>
        {quote && (
          <div className="rounded-md border border-burgundy bg-pink/30 px-4 py-3 mb-3 flex items-start gap-3">
            <div>
              <p className={optionLabel}>
                {dayKindLabels[quote.venueRental.dayKind]},{" "}
                {wedding
                  ? seasons[quote.venueRental.season].label.toLowerCase()
                  : "3 hours"}
              </p>
              {quote.venueRental.holiday && (
                <p className="text-body-extra-small font-dm-sans text-burgundy mt-1">
                  {quote.venueRental.holiday}
                  {quote.venueRental.holidayDay ? "" : " weekend"}: Saturday rate
                  {quote.lineItems.some((item) => item.id === "holiday-fee") && ` + ${formatMoney(HOLIDAY_FEE)} holiday fee`}
                </p>
              )}
            </div>
            <span className={optionPrice}>
              {formatMoney(quote.venueRental.amount)}
            </span>
          </div>
        )}
        {wedding ? (
          <div className="space-y-3">
            {venueAddOns.map((addOn) => (
              <label key={addOn.id} className={optionCard}>
                <input
                  type="checkbox"
                  name={addOn.id}
                  checked={selections[addOn.id]}
                  onChange={(e) => update({ [addOn.id]: e.target.checked })}
                  className="mt-1.5 accent-burgundy"
                />
                <span>
                  <span className={`block ${optionLabel}`}>{addOn.label}</span>
                  <span className="block text-body-extra-small font-dm-sans text-gray">
                    {addOn.description}
                  </span>
                </span>
                <span className={optionPrice}>{formatMoney(addOn.price)}</span>
              </label>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-md border border-gray/30 bg-white px-4 py-3">
            <label htmlFor="quote-extraHours" className="flex-1">
              <span className={`block ${optionLabel}`}>Extra hours</span>
              <span className="block text-body-extra-small font-dm-sans text-gray">
                Keep the celebration going beyond 3 hours.
              </span>
            </label>
            <select
              id="quote-extraHours"
              name="extraHours"
              value={selections.extraHours}
              onChange={(e) => update({ extraHours: Number(e.target.value) })}
              className="rounded-md border border-gray/30 bg-white px-2 py-1 text-body-extra-small font-dm-sans text-ground focus:outline-none focus:border-burgundy"
            >
              {Array.from({ length: MAX_EXTRA_HOURS + 1 }, (_, h) => (
                <option key={h} value={h}>
                  {h === 0 ? "None" : `${h} ${h === 1 ? "hour" : "hours"}`}
                </option>
              ))}
            </select>
            <span className={optionPrice}>
              {formatMoney(EXTRA_HOUR_RATE)}/hr
            </span>
          </div>
        )}
      </fieldset>

      <fieldset>
        <legend className={sectionTitle}>Bar package</legend>
        <p className={sectionHint}>
          Priced per guest, with a {formatMoney(barMinimums[eventType])}{" "}
          minimum.
        </p>
        <div className="space-y-3">
          {barPackages.map((pkg) => (
            <label key={pkg.id} className={optionCard}>
              <input
                type="radio"
                name="barPackage"
                value={pkg.id}
                required
                checked={selections.barPackage === pkg.id}
                onChange={() => update({ barPackage: pkg.id as BarPackageId })}
                className="mt-1.5 accent-burgundy"
              />
              <span>
                <span className={`block ${optionLabel}`}>{pkg.label}</span>
                <span className="block text-body-extra-small font-dm-sans text-gray">
                  {pkg.description}
                </span>
              </span>
              <span className={optionPrice}>
                {pkg.perGuest > 0
                  ? `${formatMoney(pkg.perGuest)} pp`
                  : formatMoney(0)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

/** Line items, notes and totals, or `emptyText` while the event details are invalid. */
export function EstimateSummary({
  quote,
  selections,
  emptyText = "Fix your event details above to see your estimate.",
}: {
  quote: Quote | null;
  selections: QuoteSelections;
  emptyText?: string;
}) {
  return quote ? (
    <div aria-live="polite">
      <ul className="space-y-2 mb-4">
        {quote.lineItems.map((item) => (
          <li
            key={item.id}
            className={`flex items-baseline justify-between gap-4 text-body-extra-small ${item.emphasis ? "font-bold text-burgundy" : "text-ground"}`}
          >
            <span>
              {item.label}
              {item.detail && (
                <span
                  className={`block text-label-small ${item.emphasis ? "font-bold" : "text-gray"}`}
                >
                  {item.detail}
                </span>
              )}
            </span>
            <span className="tabular-nums shrink-0">
              {formatMoney(item.amount)}
            </span>
          </li>
        ))}
      </ul>
      {!selections.barPackage && (
        <p className="text-body-extra-small text-gray mb-4">
          Choose a bar package to complete your quote.
        </p>
      )}
      {quote.notes.map((note) => (
        <p key={note} className="text-label-small text-burgundy mb-2">
          {note}
        </p>
      ))}
      <dl className="space-y-2 border-t border-gray/30 pt-4">
        <TotalRow label="Subtotal" amount={formatMoney(quote.subtotal)} />
        <TotalRow label="Alcohol tax" amount={formatMoney(quote.alcoholTax)} />
        <TotalRow label="Total" amount={formatMoney(quote.total)} strong />
      </dl>
    </div>
  ) : (
    <p className="text-body-extra-small text-gray">{emptyText}</p>
  );
}
