import {
  buildDayOfQuery,
  coupleChoices,
  formatLength,
  buildTimeline,
  formatDayOfTime,
  formatDuration,
  rehearsalDate,
  type DayOfChoices,
} from "@/lib/dayof";
import { Container } from "./Container";
import { timelineBodyClass, timelineDotClass, timelineRowClass } from "./dayofTimelineStyles";

/**
 * The read-only day-of timeline at /dayof-itinerary/view: the couple's rows only,
 * with no controls for changing them and no link back to the builder. A server
 * component, so it ships no editing code at all.
 */

const green = "text-[#435245]";
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-burgundy";

export function DayOfView({ choices: given }: { choices: DayOfChoices }) {
  // The page parses in couple mode already; this is a second guard against staff-only content.
  const choices = coupleChoices(given);
  const t = buildTimeline(choices, "couple");
  const rehearsal = choices.rehearsal ? (choices.date ? rehearsalDate(choices.date) : null) : null;
  const summary = [
    choices.eventType === "ceremony" ? "Onsite ceremony + reception" : "Reception",
    choices.service === "plated" ? "plated dinner" : "buffet dinner",
  ].join(", ");

  return (
    <>
      <section className="pb-10 pt-8 lg:pb-14 lg:pt-14">
        <Container>
          <div className="grid gap-8 border-b border-burgundy/15 pb-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:pb-14">
            <div>
              <p className={`mb-6 text-label-small font-dm-sans uppercase tracking-[0.28em] ${green}`}>The Poppy Estate · Day of schedule</p>
              <h1 className="text-[clamp(2.25rem,9vw,6rem)] font-seriff-condensed font-light leading-[0.95] tracking-[-0.03em] text-burgundy [overflow-wrap:break-word]">
                {choices.names ?? "Your Wedding Day"}
              </h1>
            </div>
            <div className="lg:pb-2">
              <div className="mb-6 h-px w-24 bg-pink" aria-hidden="true" />
              <p className="text-body-small font-seriff leading-relaxed text-ground">
                {summary}
                <br />
                {formatDayOfTime(t.start)} to {formatDayOfTime(t.end)}
              </p>
            </div>
          </div>
        </Container>
      </section>

      <section aria-label="Day of schedule" className="pb-20 lg:pb-28">
        <Container>
          <div className="mx-auto max-w-3xl">
            {choices.rehearsal && (
              <div className="mb-10 border-b border-burgundy/15 pb-8">
                <h2 className="text-display-5 font-seriff text-burgundy">Rehearsal day</h2>
                {(rehearsal || choices.rehearsalTime !== null) && (
                  <p className="mt-1 text-body-extra-small font-dm-sans italic text-ground/70">
                    {[rehearsal?.label, choices.rehearsalTime !== null ? formatDayOfTime(choices.rehearsalTime) : null].filter(Boolean).join(" · ")}
                  </p>
                )}
                <p className="mt-3 text-body-small font-seriff text-ground">
                  {choices.rehearsalTime !== null
                    ? "Your rehearsal is onsite at The Poppy Estate."
                    : "Your rehearsal is onsite at The Poppy Estate. We’ll confirm the time with you."}
                </p>
                {choices.rehearsalNotes && <p className="mt-2 whitespace-pre-line text-body-small font-seriff text-ground">{choices.rehearsalNotes}</p>}
              </div>
            )}

            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h2 className="text-display-5 font-seriff text-burgundy">Wedding day</h2>
                {choices.date && <p className="mt-1 text-body-extra-small font-dm-sans italic text-ground/70">{choices.date.label}</p>}
              </div>
              <div className="sm:text-right">
                <p className={`text-label-medium font-dm-sans ${green}`}>{formatDuration(t.dancingMinutes)} of open dancing</p>
                <p className="mt-1 text-body-extra-small font-dm-sans text-ground/70">Estimated {formatLength(t.length)} event</p>
              </div>
            </div>

            <ol aria-label="Wedding day timeline" className="border-t border-burgundy/15 pt-4 [&>li:first-of-type]:before:top-4 [&>li:last-of-type]:before:bottom-auto [&>li:last-of-type]:before:h-4">
              {t.rows.map((row) => {
                const note = row.kind === "note" && !row.custom;
                const own = row.custom?.source === "couple";
                return (
                  <li key={row.key} className={timelineRowClass(own)}>
                    <span className="pt-0.5 text-right text-body-extra-small font-dm-sans italic text-ground/60">
                      {note ? "" : formatDayOfTime(row.time)}
                    </span>
                    <div className={timelineBodyClass}>
                      <span aria-hidden="true" className={timelineDotClass(row)} />
                      <span className={`text-body-small font-seriff ${note ? "italic text-ground/80" : own ? "text-burgundy" : "text-ground"}`}>
                        {row.label}
                      </span>
                      {row.custom && own && (
                        <span className="ml-2 inline-block rounded-full bg-pink px-2 py-0.5 align-middle text-label-small font-dm-sans uppercase tracking-[0.12em] text-burgundy">
                          Your moment{row.custom.duration > 0 ? ` · ${row.custom.duration} min` : ""}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>

            {choices.notes && (
              <div className="mt-8 border-t border-burgundy/15 pt-6">
                <h3 className={`mb-2 text-label-small font-dm-sans uppercase tracking-[0.2em] ${green}`}>Notes</h3>
                <p className="whitespace-pre-line text-body-small font-seriff text-ground">{choices.notes}</p>
              </div>
            )}

            <p className="mt-8 text-body-extra-small font-dm-sans text-ground/70">
              This is a sample timeline to help you picture your day. Our team will finalize your day-of schedule with you.
            </p>

            <div className="mt-6">
              <a
                href={`/dayof-itinerary/pdf?${buildDayOfQuery(choices)}`}
                download
                className={`inline-block rounded-full bg-[#435245] px-6 py-3 text-label-medium font-dm-sans text-white transition-colors hover:bg-burgundy ${focusRing}`}
              >
                Save as PDF
              </a>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
