"use client";

import { useState } from "react";
import { places, tourDayCopy, type Place } from "@/content/tourDay";
import {
  buildItinerary,
  buildTourDayUrl,
  EARLIEST_TOUR,
  formatTime,
  isOpenForSlot,
  LATEST_TOUR,
  NO_PICKS,
  parseTourParams,
  type PlacePicks,
} from "@/lib/itinerary";

const labelClass = "mb-2 block text-label-small font-dm-sans uppercase tracking-[0.2em] text-[#435245]";
const inputClass =
  "w-full rounded-none border border-burgundy/30 bg-white px-4 py-3 text-label-big font-dm-sans text-burgundy focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-burgundy";
const hintClass = "mt-2 text-body-extra-small font-dm-sans";
const buttonClass =
  "rounded-full px-7 py-3 text-label-medium font-dm-sans transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#435245] disabled:cursor-not-allowed disabled:opacity-50";

type Slot = keyof PlacePicks;

const SLOTS: { slot: Slot; label: string }[] = [
  { slot: "before", label: "Before the tour" },
  { slot: "after", label: "After the tour" },
  { slot: "attraction", label: "Last stop" },
];

/** Our places, grouped for the dropdowns. A place appears in the first group its categories match. */
const PLACE_GROUPS: { label: string; matches: (p: Place) => boolean }[] = [
  { label: "Coffee & treats", matches: (p) => p.categories.some((c) => c === "coffee" || c === "bakery") },
  { label: "Food & drink", matches: (p) => p.categories.some((c) => ["lunch", "brewery", "drinks", "dinner"].includes(c)) },
  { label: "Things to do", matches: () => true },
];
const groupedPlaces = (() => {
  const seen = new Set<string>();
  return PLACE_GROUPS.map((group) => {
    const members = places.filter((p) => !seen.has(p.id) && group.matches(p));
    members.forEach((p) => seen.add(p.id));
    return { label: group.label, places: members };
  }).filter((g) => g.places.length > 0);
})();

function emailMessage(link: string, names: string | null, when: string | null): string {
  const hello = names ? `Hi ${names}!` : "Hi there!";
  const visit = when ? ` for your tour on ${when}` : " for your tour";
  return `${hello} We can't wait to welcome you to The Poppy Estate${visit}. We put together a little itinerary so you can make a day of it in Aurora — coffee, the tour, and a few of our favorite local spots:\n\n${link}`;
}

export function TourLinkGenerator({ origin }: { origin: string }) {
  const [names, setNames] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [copied, setCopied] = useState<"link" | "email" | null>(null);
  const [picks, setPicks] = useState<PlacePicks>(NO_PICKS);

  const parsed = parseTourParams({ time, date, names });
  const timeValid = time !== "" && !parsed.isExample;
  const dateValid = date === "" || parsed.date !== null;
  const ready = timeValid && dateValid;

  const link = ready ? buildTourDayUrl(origin, { time: parsed.time, date: parsed.date?.iso, names: parsed.names, picks }) : "";
  // What "Automatic" would choose for each stop at this time and date.
  const automatic = ready ? buildItinerary({ minutes: parsed.minutes, date: parsed.date }).stops : [];
  const automaticName = (slot: Slot) => automatic.find((s) => s.key === slot)?.name ?? null;
  const when = ready ? [parsed.date?.label, `at ${formatTime(parsed.minutes)}`].filter(Boolean).join(" ") : null;

  async function copy(kind: "link" | "email", text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <label htmlFor="names" className={labelClass}>
          Couple&apos;s names <span className="normal-case tracking-normal text-ground/60">(optional)</span>
        </label>
        <input
          id="names"
          value={names}
          onChange={(e) => setNames(e.target.value)}
          maxLength={60}
          placeholder="Sam & Alex"
          autoComplete="off"
          className={inputClass}
        />
        <p className={`${hintClass} text-ground/70`}>
          Page heading: <span className="text-burgundy">{tourDayCopy.heading(parsed.names)}</span>
        </p>
      </div>

      <div className="grid gap-8 sm:grid-cols-2">
        <div>
          <label htmlFor="date" className={labelClass}>
            Tour date <span className="normal-case tracking-normal text-ground/60">(recommended)</span>
          </label>
          <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          <p className={`${hintClass} ${dateValid ? "text-ground/70" : "text-burgundy"}`}>
            {dateValid ? "Used to skip places that are closed that day." : "Enter a real date."}
          </p>
        </div>
        <div>
          <label htmlFor="time" className={labelClass}>
            Tour time
          </label>
          <input
            id="time"
            type="time"
            required
            min={EARLIEST_TOUR}
            max={LATEST_TOUR}
            step={300}
            value={time}
            onChange={(e) => setTime(e.target.value)}
            aria-invalid={time !== "" && !timeValid}
            className={inputClass}
          />
          <p className={`${hintClass} ${time !== "" && !timeValid ? "text-burgundy" : "text-ground/70"}`}>
            Tours start between 9:00 AM and 7:00 PM.
          </p>
        </div>
      </div>

      <fieldset className="border-t border-burgundy/15 pt-8">
        <legend className={labelClass}>
          Stops <span className="normal-case tracking-normal text-ground/60">(optional: choose from our list)</span>
        </legend>
        <div className="mt-2 flex flex-col gap-6">
          {SLOTS.map(({ slot, label }) => {
            const chosen = picks[slot];
            const closed = ready && chosen !== null && !isOpenForSlot(chosen, slot, parsed);
            const auto = automaticName(slot);
            return (
              <div key={slot}>
                <label htmlFor={`pick-${slot}`} className={labelClass}>
                  {label}
                </label>
                <select
                  id={`pick-${slot}`}
                  value={chosen ?? ""}
                  onChange={(e) => setPicks((current) => ({ ...current, [slot]: e.target.value || null }))}
                  className={inputClass}
                >
                  <option value="">Automatic{auto ? ` (${auto})` : ""}</option>
                  {groupedPlaces.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.places.map((place) => (
                        <option key={place.id} value={place.id}>
                          {place.name} · {place.distanceFromVenue}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {closed && (
                  <p className={`${hintClass} text-burgundy`}>
                    Heads up: our hours show this place closed {parsed.date ? "then" : "at that time on most days"}. It will still appear in the itinerary.
                  </p>
                )}
              </div>
            );
          })}
        </div>
        {!ready && <p className={`${hintClass} text-ground/70`}>Enter a tour time to see what Automatic picks.</p>}
      </fieldset>

      <div className="border-t border-burgundy/15 pt-8">
        <label htmlFor="link" className={labelClass}>
          Link for the couple
        </label>
        <input
          id="link"
          readOnly
          value={link}
          placeholder="Enter a tour time to create the link"
          onFocus={(e) => e.currentTarget.select()}
          className={`${inputClass} text-body-extra-small`}
        />
        {when && <p className={`${hintClass} text-ground/70`}>Itinerary for {when}.</p>}

        <div className="mt-6 flex flex-wrap gap-3" aria-live="polite">
          <button
            type="button"
            disabled={!ready}
            onClick={() => copy("link", link)}
            className={`${buttonClass} bg-[#435245] text-white hover:bg-burgundy`}
          >
            {copied === "link" ? "Copied!" : "Copy link"}
          </button>
          <button
            type="button"
            disabled={!ready}
            onClick={() => copy("email", emailMessage(link, parsed.names, when))}
            className={`${buttonClass} border border-[#435245]/40 text-[#435245] hover:border-[#435245]`}
          >
            {copied === "email" ? "Copied!" : "Copy email message"}
          </button>
          {ready ? (
            <a href={link} target="_blank" rel="noopener noreferrer" className={`${buttonClass} border border-[#435245]/40 text-[#435245] hover:border-[#435245]`}>
              Preview ↗
            </a>
          ) : (
            <span aria-disabled="true" className={`${buttonClass} cursor-not-allowed border border-[#435245]/20 text-[#435245]/50`}>
              Preview ↗
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
