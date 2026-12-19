"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState } from "react";
import { submitPromiseApplication, type PromiseApplicationState } from "@/app/thepoppypromise/actions";
import { poppyPromise } from "@/content/promise";
import { FormBotFields } from "./FormBotFields";

const initialState: PromiseApplicationState = { status: "idle" };
const input =
  "w-full rounded-md border border-gray/30 bg-white px-4 py-3 text-body-small font-dm-sans text-ground placeholder:text-gray focus:outline-none focus:border-bark transition-colors";

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1 text-label-small font-dm-sans text-burgundy">{message}</p> : null;
}

export function PoppyPromiseView() {
  const [state, formAction, pending] = useActionState(submitPromiseApplication, initialState);
  const errors = state.status === "error" ? state.fieldErrors : undefined;
  const { photos, gift, form } = poppyPromise;

  return (
    <article className="pb-16 pt-6 lg:pb-24">
      <header className="mx-auto max-w-4xl px-6 text-center">
        <p className="text-label-small font-dm-sans uppercase tracking-[0.35em] text-ground">{poppyPromise.eyebrow}</p>
        <h1 className="mt-4 text-[clamp(44px,8.5vw,104px)] leading-[1.05] font-seriff text-bark lg:whitespace-nowrap">
          {poppyPromise.title}
        </h1>
        <p className="mt-4 text-display-6 sm:text-display-5 font-seriff italic text-bark/80">{poppyPromise.subtitle}</p>
        <p className="mt-8 text-body-small font-dm-sans text-ground">{poppyPromise.intro}</p>
      </header>

      <div className="mx-auto mt-10 grid max-w-6xl grid-cols-1 gap-4 px-6 sm:grid-cols-3 sm:gap-6 lg:px-10">
        {photos.map((photo, i) => (
          <div key={photo.src} className="relative aspect-[3/4] overflow-hidden rounded-md bg-light-gold">
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              priority={i < 2}
              sizes="(min-width: 1152px) 370px, (min-width: 640px) 33vw, 100vw"
              className="object-cover"
            />
          </div>
        ))}
      </div>

      <div className="mx-auto max-w-3xl px-6">
        <section className="mt-12 text-center" aria-labelledby="promise-gift">
          <h2 id="promise-gift" className="text-display-6 font-dm-sans font-semibold text-ground">
            {gift.heading}
          </h2>
          <ul className="mt-4 space-y-3 text-body-small font-dm-sans text-ground">
            {gift.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <hr className="my-10 border-gray/20" />

        <section aria-labelledby="promise-form">
          <h2 id="promise-form" className="text-center text-display-6 font-dm-sans font-semibold text-ground">
            {form.heading}
          </h2>
          {state.status === "success" ? (
            <p role="status" className="mt-6 text-center text-body font-seriff text-bark">
              {form.success}
            </p>
          ) : (
            <form action={formAction} className="mt-6 space-y-4" noValidate>
              <FormBotFields formName="poppy-promise" />
              <div>
                <label htmlFor="promise-name" className="sr-only">
                  Your full name
                </label>
                <input id="promise-name" name="name" required maxLength={100} autoComplete="name" placeholder="Your Full Name" className={input} />
                <FieldError message={errors?.name} />
              </div>
              <div>
                <label htmlFor="promise-partner" className="sr-only">
                  Your partner’s full name
                </label>
                <input id="promise-partner" name="partnerName" required maxLength={100} autoComplete="off" placeholder="Your Partner’s Full Name" className={input} />
                <FieldError message={errors?.partnerName} />
              </div>
              <div>
                <label htmlFor="promise-email" className="sr-only">
                  Email address
                </label>
                <input id="promise-email" name="email" type="email" required maxLength={254} autoComplete="email" placeholder="Email Address" className={input} />
                <FieldError message={errors?.email} />
              </div>
              <div>
                <label htmlFor="promise-story" className="block text-center text-label-medium font-dm-sans text-ground mb-2">
                  {form.storyLabel}
                </label>
                <textarea id="promise-story" name="story" required rows={6} maxLength={5000} placeholder={form.storyHint} className={input} />
                <FieldError message={errors?.story} />
              </div>
              {state.status === "error" && state.message && (
                <p role="alert" className="text-center text-body-extra-small font-dm-sans text-burgundy">
                  {state.message}
                </p>
              )}
              <button
                type="submit"
                disabled={pending}
                className="w-full rounded-md bg-bark px-6 py-4 text-label-big font-dm-sans uppercase tracking-wide text-white transition-colors hover:bg-ground cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pending ? "Sending…" : form.submit}
              </button>
            </form>
          )}
          <p className="mt-4 text-center text-label-small font-dm-sans text-ground">
            <Link href="/terms" className="underline underline-offset-4 hover:text-bark">
              Terms &amp; Conditions
            </Link>
          </p>
        </section>
      </div>
    </article>
  );
}
