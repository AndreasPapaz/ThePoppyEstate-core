"use client";

import { Component, lazy, Suspense, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { Container } from "./Container";
import { attractionLabels, tourDayCopy, type AttractionCategory } from "@/content/tourDay";
import { buildItinerary, formatTime, partOfDay, type Stop, type TourParams } from "@/lib/itinerary";

/** Give up on the map (and show the fallback) if its code hasn't loaded by then. */
const MAP_LOAD_TIMEOUT_MS = 10_000;

const MAP_UNAVAILABLE = "The map couldn\u2019t load. Use the Directions links to find each stop.";

/**
 * Leaflet needs `window`, so the map is loaded lazily and only rendered after
 * mount. The timeout turns a blocked or hung chunk into an error, which the
 * error boundary below shows as the fallback message instead of an endless
 * "Loading map…".
 */
const TourDayMap = lazy(() =>
  Promise.race([
    import("./TourDayMap").then((m) => ({ default: m.TourDayMap })),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Map load timed out")), MAP_LOAD_TIMEOUT_MS)),
  ]),
);

const subscribeNoop = () => () => {};
/** False during SSR and hydration, true once running in the browser. */
const useIsClient = () => useSyncExternalStore(subscribeNoop, () => true, () => false);

function MapPlaceholder({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full min-h-72 items-center justify-center bg-light-bluegreen px-6 text-center text-body-extra-small font-dm-sans text-ground">
      {children}
    </div>
  );
}

/** Keeps the itinerary usable if the map script or tiles fail. */
class MapErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <MapPlaceholder>{MAP_UNAVAILABLE}</MapPlaceholder>
    ) : (
      this.props.children
    );
  }
}

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-burgundy";

type AttractionPicker = {
  options: AttractionCategory[];
  active: AttractionCategory | null;
  onPick: (category: AttractionCategory) => void;
};

function AttractionChoices({ stop, picker }: { stop: Stop; picker: AttractionPicker }) {
  return (
    <fieldset className="mb-5">
      <legend className="mb-2 text-label-small font-dm-sans uppercase tracking-[0.2em] text-[#435245]">
        {tourDayCopy.attractionLabel(partOfDay(stop.minutes))}
      </legend>
      <div className="flex flex-wrap gap-2">
        {picker.options.map((category) => {
          const active = picker.active === category;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={active}
              onClick={() => picker.onPick(category)}
              className={`rounded-full border px-4 py-2 text-label-medium font-dm-sans transition-colors ${focusRing} ${
                active ? "border-[#435245] bg-[#435245] text-white" : "border-[#435245]/40 text-[#435245] hover:border-[#435245]"
              }`}
            >
              {attractionLabels[category]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function StopCard({
  stop,
  selected,
  onSelect,
  picker,
}: {
  stop: Stop;
  selected: boolean;
  onSelect: () => void;
  /** Shown on the closing stop when there's more than one attraction to choose from. */
  picker?: AttractionPicker;
}) {
  const isVenue = stop.kind === "venue";
  return (
    <li className="relative grid grid-cols-1 sm:grid-cols-[6.5rem_1fr] sm:gap-6">
      <div className="mb-3 flex items-baseline gap-3 sm:mb-0 sm:block sm:pt-1 sm:text-right">
        <p className="text-label-big font-dm-sans text-burgundy">{stop.time}</p>
        <p className="text-label-small font-dm-sans uppercase tracking-[0.18em] text-[#435245] sm:mt-1">{stop.label}</p>
      </div>
      <div
        className={`border-l-2 pb-10 pl-5 sm:pl-7 ${isVenue ? "border-burgundy" : "border-pink"} ${selected ? "bg-light-gold/40" : ""}`}
      >
        {picker && <AttractionChoices stop={stop} picker={picker} />}
        <div className="flex items-start gap-3">
          {stop.pin !== null && (
            <span
              aria-hidden="true"
              className={`mt-1 flex size-7 shrink-0 items-center justify-center rounded-full text-label-small font-dm-sans text-white ${isVenue ? "bg-burgundy" : "bg-[#435245]"}`}
            >
              {stop.pin}
            </span>
          )}
          <h3 className="text-display-5 font-seriff-condensed font-light leading-[1.05] text-burgundy">{stop.name}</h3>
        </div>
        <p className="mt-3 max-w-xl text-body-small font-seriff text-ground">{stop.description}</p>
        {stop.address && (
          <p className="mt-3 text-body-extra-small font-dm-sans text-ground/80">
            {stop.address}
            {stop.distanceFromVenue && <> · {stop.distanceFromVenue} from the estate</>}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-label-small font-dm-sans uppercase tracking-[0.18em]">
          {stop.pin !== null && (
            <button type="button" onClick={onSelect} className={`uppercase text-[#435245] underline-offset-4 hover:underline ${focusRing}`}>
              Show on map
            </button>
          )}
          {stop.directionsUrl && (
            <a href={stop.directionsUrl} target="_blank" rel="noopener noreferrer" className={`text-[#435245] underline-offset-4 hover:underline ${focusRing}`}>
              Directions ↗<span className="sr-only"> to {stop.name} (opens in a new tab)</span>
            </a>
          )}
          {stop.website && (
            <a href={stop.website} target="_blank" rel="noopener noreferrer" className={`text-[#435245] underline-offset-4 hover:underline ${focusRing}`}>
              Website ↗<span className="sr-only"> for {stop.name} (opens in a new tab)</span>
            </a>
          )}
        </div>
      </div>
    </li>
  );
}

export function TourDayView({ initial }: { initial: TourParams }) {
  const [attraction, setAttraction] = useState<AttractionCategory | null>(null);
  const [selectedPin, setSelectedPin] = useState<number | null>(null);
  const isClient = useIsClient();

  // The tour time comes from the link only; couples can't change it on the page.
  const itinerary = useMemo(
    () => buildItinerary({ minutes: initial.minutes, date: initial.date, picks: initial.picks }, attraction),
    [initial.minutes, initial.date, initial.picks, attraction],
  );

  const picker: AttractionPicker | undefined =
    itinerary.availableAttractions.length > 1
      ? {
          options: itinerary.availableAttractions,
          active: itinerary.attraction,
          onPick: (category) => {
            setAttraction(category);
            setSelectedPin(null);
          },
        }
      : undefined;

  return (
    <>
      <section className="pb-12 pt-8 lg:pb-16 lg:pt-14">
        <Container>
          <div className="grid gap-10 border-b border-burgundy/15 pb-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:pb-16">
            <div>
              <p className="mb-7 text-label-small font-dm-sans uppercase tracking-[0.28em] text-[#435245]">
                {tourDayCopy.eyebrow}
              </p>
              <h1 className="text-[clamp(2.25rem,11vw,7rem)] font-seriff-condensed font-light leading-[0.9] tracking-[-0.03em] text-burgundy [overflow-wrap:break-word]">
                {tourDayCopy.heading(initial.names)}
              </h1>
            </div>
            <div className="lg:pb-2">
              <div className="mb-7 h-px w-24 bg-pink" aria-hidden="true" />
              {!initial.isExample && (
                <p className="mb-3 text-label-small font-dm-sans uppercase tracking-[0.2em] text-[#435245]">
                  {[initial.date?.label, tourDayCopy.tourTime(formatTime(initial.minutes))].filter(Boolean).join(" · ")}
                </p>
              )}
              <p className="max-w-xl text-body font-seriff leading-relaxed text-ground">{tourDayCopy.intro}</p>
            </div>
          </div>
        </Container>
      </section>

      <section aria-label="Your itinerary" className="pb-20 lg:pb-28">
        <Container>
          {initial.isExample && (
            <p role="status" className="mb-10 border-l-4 border-bright-gold bg-butter/50 px-5 py-4 text-body-small font-seriff text-ground">
              {tourDayCopy.exampleNotice}
            </p>
          )}

          <div className="grid gap-12 lg:grid-cols-[1fr_minmax(0,0.9fr)] lg:gap-16">
            <ol aria-label="Tour-day stops" aria-live="polite" className="order-2 lg:order-1">
              {itinerary.stops.map((stop) => (
                <StopCard
                  key={stop.key}
                  stop={stop}
                  selected={stop.pin !== null && stop.pin === selectedPin}
                  onSelect={() => setSelectedPin(stop.pin)}
                  picker={stop.key === "attraction" ? picker : undefined}
                />
              ))}
            </ol>

            <div
              role="region"
              aria-label={tourDayCopy.mapLabel}
              className="order-1 h-72 overflow-hidden border border-burgundy/15 sm:h-96 lg:sticky lg:top-8 lg:order-2 lg:h-[560px]"
            >
              {isClient ? (
                <MapErrorBoundary>
                  <Suspense fallback={<MapPlaceholder>Loading map…</MapPlaceholder>}>
                    <TourDayMap stops={itinerary.stops} selectedPin={selectedPin} onSelect={setSelectedPin} />
                  </Suspense>
                </MapErrorBoundary>
              ) : (
                <MapPlaceholder>Loading map…</MapPlaceholder>
              )}
            </div>
          </div>

          <p className="mt-6 text-body-extra-small font-dm-sans text-ground/70">{tourDayCopy.footnote}</p>
        </Container>
      </section>
    </>
  );
}
