"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { floorById, tourSpaceCopy, type Room } from "@/content/tourSpace";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy";

function capacityText(room: Room) {
  const c = room.capacity;
  if (!c) return null;
  const parts = [c.seated && `${c.seated} seated`, c.standing && `${c.standing} cocktail-style`].filter(Boolean);
  return parts.length ? `Up to ${parts.join(" · ")}` : null;
}

/**
 * Details for one room. A non-modal dialog: focus moves in when it opens, Escape closes it,
 * and focus goes back to whatever opened it.
 */
export function RoomCard({ room, onClose }: { room: Room; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (opener && opener !== document.body && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [room.id]);

  const capacity = capacityText(room);
  const titleId = `room-card-${room.id}`;

  return (
    <section
      role="dialog"
      aria-labelledby={titleId}
      className="pointer-events-auto flex max-h-full w-full flex-col overflow-hidden bg-white shadow-[0_8px_30px_rgba(0,0,0,0.18)] sm:w-[380px]"
    >
      {room.photos.length > 0 && (
        <div className="relative aspect-[16/9] w-full shrink-0 bg-light-gold sm:aspect-[3/2]">
          <Image src={room.photos[0].src} alt={room.photos[0].alt} fill sizes="(min-width: 640px) 380px, 100vw" className="object-cover" />
        </div>
      )}
      <div className="flex flex-col gap-3 overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-dm-sans text-label-small uppercase tracking-[0.12em] text-ground">{floorById(room.floor).label}</p>
            <h2 id={titleId} className="condensed-light text-display-5 leading-[1.05] text-burgundy">
              {room.name}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className={`-mr-1 shrink-0 rounded-full p-2 text-ground hover:bg-light-gold ${focusRing}`}
            aria-label={`${tourSpaceCopy.close} ${room.name}`}
          >
            <svg aria-hidden width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M3 3l12 12M15 3L3 15" />
            </svg>
          </button>
        </div>
        <p className="font-dm-sans text-body-extra-small text-ground">{room.description}</p>
        {capacity && <p className="font-dm-sans text-body-extra-small font-medium text-black">{capacity}</p>}
        {room.photos.length > 1 && (
          <ul className="flex gap-2 overflow-x-auto">
            {room.photos.slice(1).map((p) => (
              <li key={p.src} className="relative h-16 w-24 shrink-0">
                <Image src={p.src} alt={p.alt} fill sizes="96px" className="object-cover" />
              </li>
            ))}
          </ul>
        )}
        <Link
          href={tourSpaceCopy.bookTourHref}
          className={`mt-1 inline-flex items-center justify-center bg-burgundy px-5 py-3 font-dm-sans text-label-medium uppercase tracking-[0.08em] text-white hover:bg-black ${focusRing}`}
        >
          {tourSpaceCopy.bookTour}
        </Link>
      </div>
    </section>
  );
}
