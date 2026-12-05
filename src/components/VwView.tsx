"use client";

import { useActionState } from "react";
import Image from "next/image";
import { Container } from "./Container";
import { FormBotFields, useClientValue } from "./FormBotFields";
import { joinWaitlist, type WaitlistFormState } from "@/app/vw/actions";
import { busOccasionOptions } from "@/app/vw/schema";
import { NAME_INPUT_PATTERN, todayInVenueTimeZone } from "@/app/contact/schema";
import { vw } from "@/content/vw";

const initialState: WaitlistFormState = { status: "idle" };

const labelClassName =
  "block text-label-medium font-dm-sans text-burgundy mb-2";
const inputClassName =
  "w-full rounded-full border border-gray/30 bg-white px-6 py-3 text-body-small font-seriff text-ground placeholder:text-gray/60 focus:outline-none focus:border-burgundy transition-colors";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 text-label-small font-dm-sans text-burgundy">
      {message}
    </p>
  );
}

function WaitlistForm() {
  const [state, formAction, pending] = useActionState(
    joinWaitlist,
    initialState,
  );
  const minEventDate = useClientValue(todayInVenueTimeZone);
  const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;

  if (state.status === "success") {
    return (
      <p
        className="text-body font-seriff text-burgundy text-center"
        role="status"
      >
        You&apos;re on the list! We&apos;ll be in touch as soon as bookings
        open. A confirmation has been sent to your email.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-7">
      <FormBotFields formName="vw-waitlist" />

      <div>
        <label htmlFor="fullName" className={labelClassName}>
          Full Name <span aria-hidden="true">*</span>
        </label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          required
          maxLength={100}
          pattern={NAME_INPUT_PATTERN}
          autoComplete="name"
          placeholder="Enter your first and last name"
          title="Letters, spaces, hyphens and apostrophes only."
          className={inputClassName}
        />
        <FieldError message={fieldErrors?.fullName} />
      </div>

      <div>
        <label htmlFor="email" className={labelClassName}>
          Email Address <span aria-hidden="true">*</span>
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="Enter your email address"
          className={inputClassName}
        />
        <FieldError message={fieldErrors?.email} />
      </div>

      <div>
        <label htmlFor="eventDate" className={labelClassName}>
          Event Date <span aria-hidden="true">*</span>
        </label>
        <input
          id="eventDate"
          name="eventDate"
          type="date"
          required
          min={minEventDate}
          className={inputClassName}
        />
        <FieldError message={fieldErrors?.eventDate} />
      </div>

      <fieldset>
        <legend className={labelClassName}>
          What would you like to rent the bus for?{" "}
          <span aria-hidden="true">*</span>
        </legend>
        <div className="mt-2 flex flex-col gap-3">
          {busOccasionOptions.map((option) => (
            <label
              key={option}
              className="flex cursor-pointer items-center gap-3 text-body-small font-seriff text-ground"
            >
              <input
                type="radio"
                name="occasion"
                value={option}
                required
                className="h-5 w-5 shrink-0 cursor-pointer accent-burgundy"
              />
              {option}
            </label>
          ))}
        </div>
        <FieldError message={fieldErrors?.occasion} />
      </fieldset>

      <div>
        <label htmlFor="details" className={labelClassName}>
          Tell us a little about your event (optional)
        </label>
        <textarea
          id="details"
          name="details"
          rows={5}
          maxLength={2000}
          placeholder="We'd love to hear what you have in mind…"
          className="w-full resize-none rounded-3xl border border-gray/30 bg-white px-6 py-4 text-body-small font-seriff text-ground placeholder:text-gray/60 focus:outline-none focus:border-burgundy transition-colors"
        />
        <FieldError message={fieldErrors?.details} />
      </div>

      {state.status === "error" && state.message && (
        <p className="text-label-small font-dm-sans text-burgundy text-center">
          {state.message}
        </p>
      )}

      <div className="text-center">
        <button
          type="submit"
          disabled={pending}
          className="inline-block text-label-medium font-dm-sans text-white bg-burgundy hover:bg-pink hover:text-burgundy rounded-full px-10 py-3 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {pending ? "Joining…" : "Join the Waitlist"}
        </button>
      </div>
    </form>
  );
}

export function VwView() {
  return (
    <>
      <section aria-label="VW bus video" className="pt-8 lg:pt-14">
        <Container>
          <video
            className="aspect-[1320/700] w-full rounded-md bg-light-gold object-cover"
            src={vw.video.src}
            poster={vw.video.poster}
            aria-label={vw.video.label}
            preload="metadata"
            playsInline
            controls
          />
        </Container>
      </section>

      <section className="py-16 lg:py-24">
        <Container>
          <div className="mx-auto max-w-2xl">
            <div className="text-center">
              <h1 className="text-display-3 sm:text-display-2 font-seriff-condensed font-light text-burgundy mb-4">
                {vw.heading}
              </h1>
              <p className="text-body font-seriff italic text-ground">
                {vw.tagline}
              </p>
            </div>
            <p className="mt-6 text-body font-seriff text-ground">{vw.intro}</p>
            <div
              className="my-10 h-px w-full bg-burgundy/15"
              aria-hidden="true"
            />
            <WaitlistForm />
          </div>
        </Container>
      </section>

      <section aria-label="VW bus photos" className="pb-24 lg:pb-32">
        <Container>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {vw.images.map((image) => (
              <div
                key={image.src}
                className="relative aspect-[16/9] overflow-hidden rounded-md"
              >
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
      </section>
    </>
  );
}
