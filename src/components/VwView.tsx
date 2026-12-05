"use client";

import { useActionState, useEffect, useRef } from "react";
import Image from "next/image";
import { Container } from "./Container";
import { VwPhotoCarousel } from "./VwPhotoCarousel";
import { FormBotFields, useClientValue } from "./FormBotFields";
import { joinWaitlist, type WaitlistFormState } from "@/app/vw/actions";
import { rentalTypeOptions } from "@/app/vw/schema";
import { todayInVenueTimeZone } from "@/app/contact/schema";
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

function ConfirmationDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="vw-confirmation-heading"
      closedby="any"
      className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-3xl bg-white p-8 text-center shadow-xl backdrop:bg-ground/60 sm:p-12"
    >
      <h2
        id="vw-confirmation-heading"
        className="text-display-4 font-seriff-condensed font-light text-burgundy mb-6"
      >
        {vw.confirmation.heading}
      </h2>
      <div className="flex flex-col gap-4 text-body font-seriff text-ground">
        {vw.confirmation.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <form method="dialog" className="mt-8">
        <button
          type="submit"
          autoFocus
          className="inline-block text-label-medium font-dm-sans text-white bg-burgundy hover:bg-pink hover:text-burgundy rounded-full px-10 py-3 transition-colors cursor-pointer"
        >
          Close
        </button>
      </form>
    </dialog>
  );
}

function WaitlistForm() {
  const [state, formAction, pending] = useActionState(
    joinWaitlist,
    initialState,
  );
  const minEventDate = useClientValue(todayInVenueTimeZone);
  const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;
  const values = state.status === "error" ? state.values : undefined;
  const errorMessage =
    state.status === "error"
      ? (state.message ??
        (fieldErrors && Object.keys(fieldErrors).length > 0
          ? "Please fix the highlighted fields above."
          : undefined))
      : undefined;

  if (state.status === "success") {
    return (
      <>
        <ConfirmationDialog />
        <p
          role="status"
          className="text-center text-display-4 font-seriff-condensed font-light text-burgundy"
        >
          {vw.confirmation.heading}
        </p>
      </>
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
          autoComplete="name"
          defaultValue={values?.fullName}
          placeholder="Enter your name"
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
          defaultValue={values?.email}
          placeholder="Enter your email address"
          className={inputClassName}
        />
        <FieldError message={fieldErrors?.email} />
      </div>

      <div>
        <label htmlFor="phone" className={labelClassName}>
          Phone Number <span aria-hidden="true">*</span>
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          maxLength={30}
          placeholder="Enter your phone number"
          defaultValue={values?.phone}
          className={inputClassName}
        />
        <FieldError message={fieldErrors?.phone} />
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
          defaultValue={values?.eventDate}
          className={inputClassName}
        />
        <FieldError message={fieldErrors?.eventDate} />
      </div>

      <fieldset>
        <legend className={labelClassName}>
          Rental Type <span aria-hidden="true">*</span>
        </legend>
        <div className="mt-2 flex flex-col gap-3">
          {rentalTypeOptions.map((option) => (
            <label
              key={option}
              className="flex cursor-pointer items-center gap-3 text-body-small font-seriff text-ground"
            >
              <input
                type="radio"
                name="rentalType"
                value={option}
                required
                defaultChecked={values?.rentalType === option}
                className="h-5 w-5 shrink-0 cursor-pointer accent-burgundy"
              />
              {option}
            </label>
          ))}
        </div>
        <FieldError message={fieldErrors?.rentalType} />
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
          defaultValue={values?.details}
          placeholder="We'd love to hear what you have in mind…"
          className="w-full resize-none rounded-3xl border border-gray/30 bg-white px-6 py-4 text-body-small font-seriff text-ground placeholder:text-gray/60 focus:outline-none focus:border-burgundy transition-colors"
        />
        <FieldError message={fieldErrors?.details} />
      </div>

      {errorMessage && (
        <p role="alert" className="text-label-small font-dm-sans text-burgundy text-center">
          {errorMessage}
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

      <section className="pt-16 pb-12 lg:pt-24 lg:pb-16">
        <Container>
          <div className="mx-auto max-w-2xl">
            <div className="text-center">
              <h1 className="text-display-3 sm:text-display-2 font-seriff-condensed font-light text-burgundy mb-4">
                {vw.heading}
              </h1>
            </div>
            <p className="mt-6 text-body font-seriff text-ground">{vw.intro}</p>
          </div>
        </Container>
      </section>

      <section aria-label="VW bus photos">
        <div className="md:hidden">
          <VwPhotoCarousel photos={vw.images} />
        </div>
        <Container className="hidden md:block">
          <div className="grid grid-cols-3 gap-8">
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
                  sizes="33vw"
                />
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section
        aria-label="Waitlist form"
        className="pt-12 pb-24 lg:pt-16 lg:pb-32"
      >
        <Container>
          <div className="mx-auto max-w-2xl">
            <div
              className="mb-10 h-px w-full bg-burgundy/15"
              aria-hidden="true"
            />
            <WaitlistForm />
          </div>
        </Container>
      </section>
    </>
  );
}
