"use client";

import { useActionState, useEffect, useState } from "react";
import Image from "next/image";
import { Container } from "./Container";
import { submitInquiry, type InquiryFormState } from "@/app/contact/actions";
import { eventTypes, hearAboutUsOptions, NAME_INPUT_PATTERN, todayInVenueTimeZone } from "@/app/contact/schema";
import { FormBotFields, useClientValue } from "./FormBotFields";
import { QuoteBuilder } from "./QuoteBuilder";
import { quoteCopy } from "@/content/pricing";
import { clearQuoteAccess, loadQuoteAccess, saveQuoteAccess, type SavedQuote } from "@/lib/quote/savedQuote";

export const inputClassName =
  "w-full rounded-md border border-gray/30 bg-white px-4 py-3 text-body-small font-seriff text-ground focus:outline-none focus:border-burgundy transition-colors";

const initialState: InquiryFormState = { status: "idle" };

export function Field({
  label,
  name,
  type = "text",
  required = false,
  error,
  className = "",
  ...inputProps
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  error?: string;
  /** Extra classes for the field wrapper, e.g. to span both grid columns. */
  className?: string;
} & Pick<
  React.InputHTMLAttributes<HTMLInputElement>,
  "pattern" | "title" | "min" | "max" | "maxLength" | "autoComplete" | "inputMode"
>) {
  return (
    <div className={className}>
      <label htmlFor={name} className="block text-label-medium font-dm-sans text-burgundy mb-2">
        {label} {required && <span aria-hidden="true">*</span>}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        className={inputClassName}
        {...inputProps}
      />
      {error && <p className="mt-1 text-label-small font-dm-sans text-burgundy">{error}</p>}
    </div>
  );
}

export function ContactView({
  introNote,
  images,
  hearAboutUs,
  formName = "contact",
  showPromoCode = false,
}: {
  introNote?: string;
  images?: { src: string; alt: string }[];
  hearAboutUs?: (typeof hearAboutUsOptions)[number];
  formName?: string;
  showPromoCode?: boolean;
}) {
  const [state, formAction, pending] = useActionState(submitInquiry, initialState);
  // Controlled so the fiancé fields can follow it, and so it survives the form reset after a submit.
  const [eventType, setEventType] = useState("");
  const isWedding = eventType === "Wedding";
  const minEventDate = useClientValue(todayInVenueTimeZone);
  const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;
  const freshQuote = state.status === "success" ? state.quote : undefined;
  // A visitor who inquired in the last 15 days gets their estimator back instead of the form.
  const [returningQuote, setReturningQuote] = useState<SavedQuote | null>(null);
  useEffect(() => {
    // Read after mount: localStorage doesn't exist during the server render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReturningQuote(loadQuoteAccess());
  }, []);
  useEffect(() => {
    if (freshQuote) saveQuoteAccess(freshQuote.token, freshQuote.details);
  }, [freshQuote]);
  const quote = freshQuote ?? returningQuote ?? undefined;
  const startNewInquiry = () => {
    clearQuoteAccess();
    setReturningQuote(null);
  };

  return (
    <section className="py-16 lg:py-24">
      <Container className="max-w-3xl">
        <div className="text-center mb-12">
          {/* Right after an inquiry the page thanks the visitor; a returning visitor gets the quote builder intro. */}
          <h1 className="text-display-2 font-seriff-condensed font-light text-burgundy mb-6">
            {freshQuote
              ? `Thanks${freshQuote.details.firstName ? `, ${freshQuote.details.firstName}` : ""}!`
              : quote
                ? quoteCopy.heading
                : "We are here to help."}
          </h1>
          <p className="text-body font-seriff text-ground">
            {freshQuote ? (
              <>
                We&apos;ve received your inquiry and sent a confirmation to{" "}
                <span className="text-burgundy">{freshQuote.details.email}</span>.
              </>
            ) : quote ? (
              quoteCopy.intro
            ) : (
              <>
                Whether you&apos;re interested in booking an event or simply learning more, please
                fill out the contact form below and we&apos;ll reach out! We&apos;re also sure you
                have questions and we&apos;re here to help.
              </>
            )}
          </p>
          {introNote && !quote && (
            <p className="text-body font-seriff text-burgundy mt-4">{introNote}</p>
          )}
        </div>
      </Container>

      {images && images.length > 0 && (
        <Container className="mb-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {images.map((image) => (
              <div key={image.src} className="relative aspect-[4/3] rounded-md overflow-hidden">
                <Image
                  src={image.src}
                  alt={image.alt}
                  fill
                  className="object-cover"
                  sizes="(min-width: 768px) 33vw, 100vw"
                />
              </div>
            ))}
          </div>
        </Container>
      )}

      <Container className="max-w-3xl">
        {state.status === "success" ? (
          // With quotes configured, the quote builder below replaces this message.
          !quote && (
            <p className="text-body font-seriff text-burgundy text-center">
              Thanks — we&apos;ve received your inquiry and will be in touch. A confirmation has
              been sent to your email.
            </p>
          )
        ) : quote ? null : (
          <form action={formAction} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormBotFields formName={formName} />
            <div className="md:col-span-2">
              <label htmlFor="eventType" className="block text-label-medium font-dm-sans text-burgundy mb-2">
                Event Type <span aria-hidden="true">*</span>
              </label>
              <select
                id="eventType"
                name="eventType"
                required
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className={inputClassName}
              >
                <option value="" disabled>
                  Select an event type
                </option>
                {eventTypes.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
              {fieldErrors?.eventType && (
                <p className="mt-1 text-label-small font-dm-sans text-burgundy">{fieldErrors.eventType}</p>
              )}
            </div>
            <Field
              label="Your Name"
              name="firstName"
              required
              pattern={NAME_INPUT_PATTERN}
              maxLength={50}
              autoComplete="given-name"
              title="Letters, spaces, hyphens and apostrophes only."
              error={fieldErrors?.firstName}
            />
            <Field
              label="Last Name"
              name="lastName"
              required
              pattern={NAME_INPUT_PATTERN}
              maxLength={50}
              autoComplete="family-name"
              title="Letters, spaces, hyphens and apostrophes only."
              error={fieldErrors?.lastName}
            />
            {isWedding && (
              <>
                <Field
                  label="Fiancé Name"
                  name="fianceName"
                  required
                  pattern={NAME_INPUT_PATTERN}
                  maxLength={50}
                  autoComplete="off"
                  title="Letters, spaces, hyphens and apostrophes only."
                  error={fieldErrors?.fianceName}
                />
                <Field
                  label="Fiancé Last Name"
                  name="fianceLastName"
                  required
                  pattern={NAME_INPUT_PATTERN}
                  maxLength={50}
                  autoComplete="off"
                  title="Letters, spaces, hyphens and apostrophes only."
                  error={fieldErrors?.fianceLastName}
                />
              </>
            )}
            <Field
              label="Email"
              name="email"
              type="email"
              required
              autoComplete="email"
              error={fieldErrors?.email}
            />
            <Field
              label="Phone"
              name="phone"
              type="tel"
              required
              autoComplete="tel"
              error={fieldErrors?.phone}
            />
            <Field
              label="Event Date"
              name="eventDate"
              type="date"
              required
              min={minEventDate}
              error={fieldErrors?.eventDate}
            />
            <Field
              label="Number of Guests"
              name="guestCount"
              required
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              title="Whole number of guests, 1 to 1000."
              error={fieldErrors?.guestCount}
            />
            {showPromoCode && (
              <Field
                label="Promo Code"
                name="promoCode"
                maxLength={30}
                error={fieldErrors?.promoCode}
              />
            )}

            <div className="md:col-span-2">
              <label htmlFor="message" className="block text-label-medium font-dm-sans text-burgundy mb-2">
                Message <span aria-hidden="true">*</span>
              </label>
              <textarea
                id="message"
                name="message"
                rows={5}
                required
                className={`${inputClassName} resize-none`}
              />
              {fieldErrors?.message && (
                <p className="mt-1 text-label-small font-dm-sans text-burgundy">
                  {fieldErrors.message}
                </p>
              )}
            </div>

            {hearAboutUs ? (
              <input type="hidden" name="hearAboutUs" value={hearAboutUs} />
            ) : (
              <div className="md:col-span-2">
                <label htmlFor="hearAboutUs" className="block text-label-medium font-dm-sans text-burgundy mb-2">
                  How did you hear about us <span aria-hidden="true">*</span>
                </label>
                <select
                  id="hearAboutUs"
                  name="hearAboutUs"
                  required
                  defaultValue=""
                  className={inputClassName}
                >
                  <option value="" disabled>
                    Select an option
                  </option>
                  {hearAboutUsOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                {fieldErrors?.hearAboutUs && (
                  <p className="mt-1 text-label-small font-dm-sans text-burgundy">
                    {fieldErrors.hearAboutUs}
                  </p>
                )}
              </div>
            )}

            {state.status === "error" && state.message && (
              <p className="md:col-span-2 text-label-small font-dm-sans text-burgundy text-center">
                {state.message}
              </p>
            )}

            <div className="md:col-span-2 text-center mt-4">
              <button
                type="submit"
                disabled={pending}
                className="inline-block text-label-medium font-dm-sans text-white bg-burgundy hover:bg-pink rounded-full px-10 py-3 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {pending ? "Submitting…" : "Submit"}
              </button>
            </div>
          </form>
        )}
      </Container>

      {quote && (
        <Container className="max-w-6xl mt-12">
          {freshQuote && (
            <div className="mb-8 rounded-lg bg-pink/30 border border-burgundy/20 px-6 py-8 sm:px-10 text-center">
              <h2 className="text-display-4 font-seriff-condensed font-light text-burgundy mb-3">{quoteCopy.heading}</h2>
              <p className="text-body-small font-seriff text-ground max-w-2xl mx-auto">{quoteCopy.intro}</p>
            </div>
          )}
          <QuoteBuilder
            // A new key resets the builder's choices if the visitor starts over and inquires again.
            key={quote.token}
            token={quote.token}
            details={quote.details}
            onStartNewInquiry={freshQuote ? undefined : startNewInquiry}
            // The thanks is already at the top of the page.
            greeting={freshQuote ? false : undefined}
          />
        </Container>
      )}
    </section>
  );
}
