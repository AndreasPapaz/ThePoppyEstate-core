"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useCallback, useEffect, useReducer, useState, useSyncExternalStore, type ReactNode } from "react";
import { Container } from "./Container";
import { RoomCard } from "./tour3d/RoomCard";
import { FloorPlanFallback } from "./tour3d/FloorPlanFallback";
import { floorById, floors, roomById, tourSpaceCopy, type FloorId } from "@/content/tourSpace";
import { initialTourState, tourReducer } from "@/lib/tourState";

function SceneLoading() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-light-gold/60" role="status">
      <Image src="/poppyicon.png" alt="" width={56} height={56} className="animate-pulse motion-reduce:animate-none" />
      <p className="font-dm-sans text-body-extra-small text-ground">{tourSpaceCopy.loading}</p>
    </div>
  );
}

/** The 3D scene needs WebGL and `window`, so it is only ever loaded and rendered in the browser. */
const TourScene = dynamic(() => import("./tour3d/TourScene").then((m) => m.TourScene), {
  ssr: false,
  loading: SceneLoading,
});

const subscribeNoop = () => () => {};
const useIsClient = () => useSyncExternalStore(subscribeNoop, () => true, () => false);

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(reducedMotionQuery);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(reducedMotionQuery).matches,
    () => false,
  );
}

function canUseWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Dev/QA switches: `?fallback=1` forces the 2D plans; `?overlay=1` shows the published plan over the 3D floor (dev only). */
function readFlags() {
  const q = new URLSearchParams(window.location.search);
  return {
    forceFallback: q.get("fallback") === "1",
    planOverlay: process.env.NODE_ENV !== "production" && q.get("overlay") === "1",
  };
}

/** Any render error in the 3D scene swaps in the 2D floor plans. */
class SceneErrorBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy";
const controlBtn = `bg-white/95 px-4 py-2.5 font-dm-sans text-label-small uppercase tracking-[0.1em] text-black shadow-[0_2px_10px_rgba(0,0,0,0.12)] hover:bg-light-gold ${focusRing}`;

export function TourSpaceView() {
  const isClient = useIsClient();
  const reducedMotion = usePrefersReducedMotion();
  const [state, dispatch] = useReducer(tourReducer, initialTourState);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [flags, setFlags] = useState({ forceFallback: false, planOverlay: false, webgl: true });

  useEffect(() => {
    // Read once after mount: browser-only checks that must not run during prerendering.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFlags({ ...readFlags(), webgl: canUseWebGL() });
  }, []);

  const useFallback = flags.forceFallback || !flags.webgl || sceneFailed;
  const room = state.roomId ? roomById(state.roomId) : undefined;
  const floor = floorById(state.floor);
  const inside = state.mode !== "exterior";

  const select = useCallback((roomId: string) => dispatch({ type: "select", roomId }), []);
  const enter = useCallback(() => dispatch({ type: "enter" }), []);
  const close = useCallback(() => dispatch({ type: "close" }), []);
  const fail = useCallback(() => setSceneFailed(true), []);
  const switchFloor = (id: FloorId) => dispatch({ type: "switchFloor", floor: id });

  const roomsOnFloor = [...floor.rooms].sort((a, b) => Number(b.featured) - Number(a.featured));

  return (
    <Container className="pb-16 pt-6 lg:pb-24">
      <header className="mx-auto mb-6 max-w-3xl text-center lg:mb-8">
        <h1 className="text-display-3 leading-[1.05] text-burgundy lg:text-display-2">{tourSpaceCopy.title}</h1>
        <p className="mt-3 font-dm-sans text-body-small text-ground">{tourSpaceCopy.intro}</p>
      </header>

      <div className="relative h-[72vh] max-h-[860px] min-h-[460px] w-full overflow-hidden bg-light-gold/60">
        {!isClient ? (
          <SceneLoading />
        ) : useFallback ? (
          <FloorPlanFallback selectedRoomId={state.roomId} onSelect={select} />
        ) : (
          <SceneErrorBoundary onError={fail}>
            <TourScene
              state={state}
              reducedMotion={reducedMotion}
              planOverlay={flags.planOverlay}
              onEnter={enter}
              onSelect={select}
              onFail={fail}
            />
          </SceneErrorBoundary>
        )}

        {isClient && !useFallback && (
          <div className="pointer-events-none absolute inset-x-3 top-3 z-30 flex flex-wrap items-start gap-2">
            {inside ? (
              <>
                <div role="group" aria-label="Floor" className="pointer-events-auto flex shadow-[0_2px_10px_rgba(0,0,0,0.12)]">
                  {floors.map((f) => {
                    const active = f.id === state.floor;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => switchFloor(f.id)}
                        className={`px-4 py-2.5 font-dm-sans text-label-small uppercase tracking-[0.1em] ${focusRing} ${
                          active ? "bg-burgundy text-white" : "bg-white/95 text-black hover:bg-light-gold"
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
                <button type="button" onClick={() => dispatch({ type: "back" })} className={`pointer-events-auto ${controlBtn}`}>
                  {tourSpaceCopy.backToExterior}
                </button>
              </>
            ) : (
              <button type="button" onClick={enter} className={`pointer-events-auto ${controlBtn} bg-burgundy! text-white! hover:bg-black!`}>
                {tourSpaceCopy.exploreInside}
              </button>
            )}
          </div>
        )}

        {room && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-40 flex h-[55%] items-end sm:inset-x-auto sm:bottom-3 sm:right-3 sm:top-3 sm:h-auto sm:items-start">
            <RoomCard room={room} onClose={close} />
          </div>
        )}

        {isClient && !useFallback && (
          <p className="pointer-events-none absolute bottom-1 left-2 font-dm-sans text-[10px] text-ground/80">{tourSpaceCopy.attribution}</p>
        )}
      </div>

      {(inside || useFallback) && (
        <nav aria-label={tourSpaceCopy.roomsHeading} className="mt-6">
          {useFallback ? (
            floors.map((f) => (
              <RoomList key={f.id} heading={f.label} rooms={f.rooms} selected={state.roomId} onSelect={select} />
            ))
          ) : (
            <RoomList heading={`${tourSpaceCopy.roomsHeading} (${floor.label})`} rooms={roomsOnFloor} selected={state.roomId} onSelect={select} />
          )}
        </nav>
      )}
    </Container>
  );
}

function RoomList({
  heading,
  rooms,
  selected,
  onSelect,
}: {
  heading: string;
  rooms: readonly { id: string; name: string; featured: boolean }[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="mb-4">
      <h2 className="mb-2 font-dm-sans text-label-small uppercase tracking-[0.12em] text-ground">{heading}</h2>
      <ul className="flex flex-wrap gap-2">
        {rooms.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              aria-pressed={r.id === selected}
              onClick={() => onSelect(r.id)}
              className={`border px-3 py-2 font-dm-sans text-body-extra-small ${focusRing} ${
                r.id === selected
                  ? "border-burgundy bg-burgundy text-white"
                  : r.featured
                    ? "border-burgundy/40 bg-white text-black hover:bg-light-gold"
                    : "border-ground/20 bg-white/60 text-ground hover:bg-light-gold"
              }`}
            >
              {r.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
