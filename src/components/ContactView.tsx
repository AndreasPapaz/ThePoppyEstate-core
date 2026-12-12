"use client";

import { startTransition, useActionState } from "react";
import Image from "next/image";
import { Container } from "./Container";
import { submitInquiry, type InquiryFormState } from "@/app/contact/actions";
import { eventTypes, hearAboutUsOptions, NAME_INPUT_PATTERN, todayInVenueTimeZone } from "@/app/contact/schema";
import { FormBotFields, useClientValue } from "./FormBotFields";
import { QuoteBuilder } from "./QuoteBuilder";

const inputClassName =
  "w-full rounded-md border border-gray/30 bg-white px-4 py-3 text-body-small font-seriff text-ground focus:outline-none focus:border-burgundy transition-colors";

const initialState: InquiryFormState = { status: "idle" };

function Field({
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
  const minEventDate = useClientValue(todayInVenueTimeZone);
  const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;
  const quote = state.status === "success" ? state.quote : undefined;

  // React resets a form after its `action` runs, which wiped every field whenever the
  // inquiry failed (e.g. the email couldn't be sent) and left only a small error line.
  // Submitting through onSubmit keeps what the visitor typed; `action` stays as the
  // no-JavaScript fallback.
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  };

  return (
    <section className="py-16 lg:py-24">
      <Container className="max-w-3xl">
        <div className="text-center mb-12">
          <h1 className="text-display-2 font-seriff-condensed font-light text-burgundy mb-6">
            We are here to help.
          </h1>
          <p className="text-body font-seriff text-ground">
            Whether you&apos;re interested in booking an event or simply learning more, please
            fill out the contact form below and we&apos;ll reach out! We&apos;re also sure you
            have questions and we&apos;re here to help.
          </p>
          {introNote && (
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
        ) : (
          <form action={formAction} onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormBotFields formName={formName} />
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
            <Field
              label="Fiancé Name"
              name="fianceName"
              pattern={NAME_INPUT_PATTERN}
              maxLength={50}
              autoComplete="off"
              title="Letters, spaces, hyphens and apostrophes only."
              error={fieldErrors?.fianceName}
            />
            <Field
              label="Fiancé Last Name"
              name="fianceLastName"
              pattern={NAME_INPUT_PATTERN}
              maxLength={50}
              autoComplete="off"
              title="Letters, spaces, hyphens and apostrophes only."
              error={fieldErrors?.fianceLastName}
            />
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
              {fieldErrors?.eventType && (
                <p className="mt-1 text-label-small font-dm-sans text-burgundy">{fieldErrors.eventType}</p>
              )}
            </div>
            <Field
              label="Event Name"
              name="eventName"
              maxLength={100}
              error={fieldErrors?.eventName}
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
              <p
                role="alert"
                className="md:col-span-2 rounded-md border border-burgundy bg-pink/30 px-4 py-3 text-body-small font-dm-sans text-burgundy text-center"
              >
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
          <QuoteBuilder token={quote.token} details={quote.details} />
        </Container>
      )}
    </section>
  );
}
