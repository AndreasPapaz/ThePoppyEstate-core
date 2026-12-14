"use client";

import { useActionState, useEffect, useState } from "react";
import { Container } from "./Container";
import { Field, inputClassName } from "./ContactView";
import { FormBotFields, useClientValue } from "./FormBotFields";
import { QuoteBuilder } from "./QuoteBuilder";
import { startTourGuestQuote, type QuoteAccessState } from "@/app/quote-estimator/actions";
import { eventTypes, todayInVenueTimeZone } from "@/app/contact/schema";
import { quoteCopy } from "@/content/pricing";
import { clearQuoteAccess, loadQuoteAccess, saveQuoteAccess, type SavedQuote } from "@/lib/quote/savedQuote";

const initialState: QuoteAccessState = { status: "idle" };

/**
 * The private estimator page for couples who toured before the quote builder
 * went live: email, anticipated date and guest count open the estimator, with no inquiry.
 */
export function TourGuestQuoteView() {
  const [state, formAction, pending] = useActionState(startTourGuestQuote, initialState);
  const minEventDate = useClientValue(todayInVenueTimeZone);
  const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;
  const freshQuote = state.status === "success" ? state.quote : undefined;
  // Someone who already opened an estimator here (or inquired) in the last 15 days goes straight back to it.
  const [returningQuote, setReturningQuote] = useState<SavedQuote | null>(null);
  const [startedOver, setStartedOver] = useState(false);
  useEffect(() => {
    // Read after mount: localStorage doesn't exist during the server render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReturningQuote(loadQuoteAccess());
  }, []);
  useEffect(() => {
    if (freshQuote) saveQuoteAccess(freshQuote.token, freshQuote.details);
  }, [freshQuote]);
  const quote = (startedOver ? undefined : freshQuote) ?? returningQuote ?? undefined;
  const startOver = () => {
    clearQuoteAccess();
    setReturningQuote(null);
    setStartedOver(true);
  };

  return (
    <section className="py-16 lg:py-24">
      <Container className="max-w-3xl">
        <div className="text-center mb-12">
          <h1 className="text-display-2 font-seriff-condensed font-light text-burgundy mb-6">{quoteCopy.heading}</h1>
          <p className="text-body font-seriff text-ground">
            {quote
              ? quoteCopy.intro
              : "Thank you for touring The Poppy Estate! Tell us a little about your event to open our instant quote tool."}
          </p>
        </div>

        {state.status === "success" && !state.quote && !quote ? (
          <p className="text-body font-seriff text-burgundy text-center">Thanks! We&apos;ll be in touch.</p>
        ) : (
          !quote && (
            <form
              action={(formData) => {
                setStartedOver(false);
                formAction(formData);
              }}
              className="grid grid-cols-1 md:grid-cols-2 gap-6"
            >
              <FormBotFields formName="quote-estimator" />
              <div>
                <label htmlFor="eventType" className="block text-label-medium font-dm-sans text-burgundy mb-2">
                  Event Type <span aria-hidden="true">*</span>
                </label>
                <select id="eventType" name="eventType" required defaultValue="" className={inputClassName}>
                  <option value="" disabled>
                    Select an event type
                  </option>
                  {eventTypes.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                {fieldErrors?.eventType && <p className="mt-1 text-label-small font-dm-sans text-burgundy">{fieldErrors.eventType}</p>}
              </div>
              <Field label="Email" name="email" type="email" required autoComplete="email" error={fieldErrors?.email} />
              <Field label="Anticipated Date" name="eventDate" type="date" required min={minEventDate} error={fieldErrors?.eventDate} />
              <Field
                label="Number of Guests"
                name="guestCount"
                type="number"
                required
                min="1"
                max="1000"
                inputMode="numeric"
                error={fieldErrors?.guestCount}
              />
              {state.status === "error" && state.message && (
                <p className="md:col-span-2 text-body-small font-seriff text-burgundy text-center">{state.message}</p>
              )}
              <div className="md:col-span-2 text-center mt-4">
                <button
                  type="submit"
                  disabled={pending}
                  className="inline-block text-label-medium font-dm-sans text-white bg-burgundy hover:bg-pink rounded-full px-10 py-3 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {pending ? "Opening…" : "Build my quote"}
                </button>
              </div>
            </form>
          )
        )}
      </Container>

      {quote && (
        <Container className="max-w-6xl mt-12">
          <QuoteBuilder
            key={quote.token}
            token={quote.token}
            details={quote.details}
            onStartNewInquiry={startOver}
            greeting={
              <>
                Build as many quotes as you like, and we&apos;ll email each one to you.{" "}
                <button type="button" onClick={startOver} className="underline hover:text-ground cursor-pointer">
                  Not you, or planning a different event? Start over
                </button>
              </>
            }
          />
        </Container>
      )}
    </section>
  );
}
