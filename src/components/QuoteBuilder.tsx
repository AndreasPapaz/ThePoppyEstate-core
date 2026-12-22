"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { saveQuote, type SaveQuoteState } from "@/app/quote/actions";
import { todayInVenueTimeZone } from "@/app/contact/schema";
import { isTourPromoActive, tourPromo } from "@/content/promo";
import {
  eventTypes,
  includedAmenities,
  planningTeamHighlight,
  poppySpecial,
  quoteCopy,
  type EventType,
} from "@/content/pricing";
import { formatWeekdayDate } from "@/lib/quote/dates";
import { contactName } from "@/lib/quote/contact";
import type { HandoffDetails } from "@/lib/quote/handoff";
import { clearQuoteAccess } from "@/lib/quote/savedQuote";
import { emptySelections, priceQuote, validateEvent, type QuoteEvent, type QuoteSelections } from "@/lib/quote/pricing";
import { tourBookingUrl } from "@/lib/tourLink";
import { FormBotFields } from "./FormBotFields";
import { submitWithoutReset } from "./submitWithoutReset";
import { EstimateSummary, fieldInput, fieldLabel, QuoteOptions } from "./QuoteParts";

const initialSaveState: SaveQuoteState = { status: "idle" };

const ctaButton =
  "inline-block w-full sm:w-auto sm:min-w-[240px] text-center text-label-medium font-dm-sans rounded-full px-10 py-3 transition-colors";

export function QuoteBuilder({
  token,
  details,
  onStartNewInquiry,
  greeting,
}: {
  token: string;
  details: HandoffDetails;
  /** Replaces the line above the event summary, which by default thanks the visitor for their inquiry. `false` leaves it out. */
  greeting?: ReactNode;
  /** Given for a returning visitor: forgets this estimator and shows the inquiry form again. */
  onStartNewInquiry?: () => void;
}) {
  const [eventType, setEventType] = useState<EventType>(details.eventType);
  const [eventDate, setEventDate] = useState(details.eventDate);
  const [guestText, setGuestText] = useState(String(details.guestCount));
  const [editing, setEditing] = useState(false);
  const [sendTo, setSendTo] = useState(details.email);
  const [editingSendTo, setEditingSendTo] = useState(false);
  const [selections, setSelections] = useState<QuoteSelections>(emptySelections);
  const [saveState, saveAction, saving] = useActionState(saveQuote, initialSaveState);
  // The server no longer accepts this estimator's hand-off: stop offering it on later visits.
  useEffect(() => {
    if (saveState.status === "error" && saveState.accessLost) clearQuoteAccess();
  }, [saveState]);

  // Arriving straight from the inquiry form: show the page heading, which now introduces the quote.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const today = todayInVenueTimeZone();
  const draft = { eventType, eventDate, guestCount: guestText === "" ? NaN : Number(guestText) };
  const eventErrors = validateEvent(draft, today);
  const event: QuoteEvent | null = eventErrors.length === 0 ? draft : null;
  const quote = event ? priceQuote(event, selections) : null;
  const names = [
    contactName(details),
    [details.fianceName, details.fianceLastName].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(" & ");
  const update = (changes: Partial<QuoteSelections>) => setSelections((current) => ({ ...current, ...changes }));

  return (
    <section
      aria-label="Your instant quote"
      className="-mx-4 sm:mx-0 rounded-lg bg-white/60 border border-gray/20 px-4 py-8 sm:p-10"
    >
      <header className="text-center mb-10">
        {greeting !== false && (
        <p className="text-body-extra-small font-dm-sans text-burgundy mb-4">
          {greeting ?? (onStartNewInquiry ? (
            <>
              Welcome back{details.firstName ? `, ${details.firstName}` : ""}! Pick up where you left off.{" "}
              <button type="button" onClick={onStartNewInquiry} className="underline hover:text-ground cursor-pointer">
                Not you, or planning a different event? Start a new inquiry
              </button>
            </>
          ) : (
            <>
              Thanks, {details.firstName}! We&apos;ve received your inquiry and sent a confirmation to {details.email}.
            </>
          ))}
        </p>
        )}
        <p className="text-body-small font-seriff text-ground">
          {eventType} · {event ? formatWeekdayDate(event.eventDate) : "Choose a date"} · {Number.isFinite(draft.guestCount) ? draft.guestCount : "?"}{" "}
          guests
        </p>
        <button
          type="button"
          onClick={() => setEditing((e) => !e)}
          aria-expanded={editing}
          aria-controls="quote-event-details"
          className={`mt-3 inline-flex items-center gap-2 rounded-full border border-burgundy px-5 py-2 text-label-medium font-dm-sans transition-colors cursor-pointer ${
            editing ? "bg-burgundy text-white hover:bg-burgundy/90" : "bg-white text-burgundy hover:bg-burgundy hover:text-white"
          }`}
        >
          {editing ? (
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
              <path fillRule="evenodd" d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0l-3.5-3.5a1 1 0 1 1 1.4-1.4l2.8 2.8 6.8-6.8a1 1 0 0 1 1.4 0Z" clipRule="evenodd" />
            </svg>
          ) : (
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
              <path d="M13.6 2.9a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8l-9.4 9.4a2 2 0 0 1-.9.5l-3.3.9a.75.75 0 0 1-.9-.9l.9-3.3a2 2 0 0 1 .5-.9l9.6-9.2Z" />
            </svg>
          )}
          {editing ? "Done" : "Edit"}
        </button>
        <p className="text-body-extra-small font-dm-sans text-gray mt-1">Prepared for {names}</p>

        {editing && (
          <div id="quote-event-details" className="mt-5 mx-auto max-w-xl grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
            <div>
              <label htmlFor="quote-eventType" className={fieldLabel}>
                Event type
              </label>
              <select id="quote-eventType" value={eventType} onChange={(e) => setEventType(e.target.value as EventType)} className={fieldInput}>
                {eventTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="quote-eventDate" className={fieldLabel}>
                Event date
              </label>
              <input
                id="quote-eventDate"
                type="date"
                min={today}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className={fieldInput}
              />
            </div>
            <div>
              <label htmlFor="quote-guestCount" className={fieldLabel}>
                Guests
              </label>
              <input
                id="quote-guestCount"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                value={guestText}
                onChange={(e) => setGuestText(e.target.value.replace(/\D/g, "").slice(0, 4))}
                className={fieldInput}
              />
            </div>
          </div>
        )}
        {eventErrors.length > 0 && (
          <p role="alert" className="mt-3 text-body-extra-small font-dm-sans text-burgundy">
            {eventErrors.join(" ")}
          </p>
        )}
      </header>

      <form onSubmit={submitWithoutReset(saveAction)} className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_22rem] gap-10">
        <FormBotFields formName="quote" />
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="eventType" value={eventType} />
        <input type="hidden" name="eventDate" value={eventDate} />
        <input type="hidden" name="guestCount" value={guestText} />

        <QuoteOptions eventType={eventType} quote={quote} selections={selections} update={update} />

        <aside className="lg:sticky lg:top-8 self-start rounded-md border border-gray/30 bg-white p-5 sm:p-6 font-dm-sans">
          <h3 className="text-label-big font-semibold tracking-wide uppercase text-bark mb-4">Your estimate</h3>
          <EstimateSummary quote={quote} selections={selections} />

          {editingSendTo ? (
            <div className="mt-6">
              <label htmlFor="quote-sendTo" className={fieldLabel}>
                Email my quote to
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="quote-sendTo"
                  name="sendTo"
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  maxLength={254}
                  value={sendTo}
                  onChange={(e) => setSendTo(e.target.value)}
                  className={fieldInput}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!sendTo.trim()) setSendTo(details.email);
                    setEditingSendTo(false);
                  }}
                  className="shrink-0 text-label-small font-dm-sans text-burgundy underline underline-offset-2 hover:text-pink cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-6 text-body-extra-small font-dm-sans text-gray text-center break-words">
              <input type="hidden" name="sendTo" value={sendTo} />
              We&apos;ll email it to <span className="text-ground">{sendTo}</span>{" "}
              <button
                type="button"
                onClick={() => setEditingSendTo(true)}
                className="text-burgundy underline underline-offset-2 hover:text-pink cursor-pointer"
              >
                Edit
              </button>
            </p>
          )}
          <button
            type="submit"
            disabled={saving || !selections.barPackage || !quote}
            className="mt-4 w-full text-label-medium text-white bg-burgundy hover:bg-pink hover:text-burgundy rounded-full px-6 py-3 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? "Sending…" : saveState.status === "success" ? "Email me an updated quote" : "Email me this quote"}
          </button>
          <div role="status" className="mt-3 text-body-extra-small text-center">
            {saveState.status === "success" && (
              <p className="text-burgundy">
                Your quote is on its way{saveState.email ? ` to ${saveState.email}` : ""}. We&apos;ve sent a copy to our team too.
              </p>
            )}
            {saveState.status === "error" && <p className="text-burgundy">{saveState.message}</p>}
          </div>
          <p className="mt-3 text-label-small text-gray text-center">{quoteCopy.terms}</p>
        </aside>
      </form>

      <div className="mt-14 border-t border-gray/20 pt-10">
        <h3 className="text-display-6 sm:text-display-5 font-seriff-condensed font-light text-burgundy text-center mb-2">
          What&apos;s included with your rental
        </h3>
        <p className="text-body-extra-small font-dm-sans text-gray text-center mb-8">Every rental comes with all of this, at no extra cost.</p>
        <div className="mb-10 rounded-md bg-pink/30 px-6 py-5 text-center">
          <h4 className="text-label-medium font-dm-sans font-semibold uppercase tracking-wide text-bark mb-3">{poppySpecial.heading}</h4>
          <ul className="inline-flex flex-col items-start space-y-2 text-left">
            {poppySpecial.items.map((item) => (
              <li key={item} className="flex gap-2 text-body-extra-small font-dm-sans text-ground">
                <span aria-hidden="true" className="text-burgundy">
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {includedAmenities.map((group) => (
            <div key={group.heading}>
              <h4 className="text-label-medium font-dm-sans font-semibold uppercase tracking-wide text-bark mb-3">{group.heading}</h4>
              <ul className="space-y-2">
                {group.items.map((item) => (
                  <li key={item} className="flex gap-2 text-body-extra-small font-dm-sans text-ground">
                    <span aria-hidden="true" className="text-burgundy">
                      ✓
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {eventType === "Wedding" && (
          <div className="mt-10 rounded-md bg-pink/30 px-6 py-5 text-center">
            <h4 className="text-label-medium font-dm-sans font-semibold uppercase tracking-wide text-bark mb-2">{planningTeamHighlight.heading}</h4>
            <p className="text-body-extra-small font-dm-sans text-ground max-w-2xl mx-auto">{planningTeamHighlight.body}</p>
          </div>
        )}
        {isTourPromoActive() && (
          <p className="mt-10 text-center text-label-medium font-dm-sans font-semibold text-burgundy">
            <span className="inline-block rounded-full bg-butter px-5 py-2">{tourPromo.message}</span>
          </p>
        )}
        <div className={`${isTourPromoActive() ? "mt-4" : "mt-10"} flex flex-col sm:flex-row items-center justify-center gap-4`}>
          <a href={tourBookingUrl(today)} target="_blank" rel="noopener noreferrer" className={`${ctaButton} text-white bg-burgundy hover:bg-pink hover:text-burgundy`}>
            Book a tour
          </a>
          <Link href="/vw" target="_blank" rel="noopener noreferrer" className={`${ctaButton} text-burgundy border border-burgundy hover:bg-pink`}>
            Book the bus
          </Link>
        </div>
      </div>
    </section>
  );
}
