"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";

type Photo = { src: string; alt: string };

/** How long scrolling must pause before the carousel counts as settled. */
const SETTLE_MS = 120;

/**
 * Mobile swipe carousel that loops: a copy of the last photo sits before the first
 * and a copy of the first after the last. Settling on a copy jumps, without
 * animation, to the real photo it copies, so swiping never reaches an end.
 */
export function VwPhotoCarousel({ photos }: { photos: Photo[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const count = photos.length;
  const slides = [photos[count - 1], ...photos, photos[0]];

  /** Scrolls so slide `slideIndex` (an index into `slides`) is centered. */
  const scrollToSlide = useCallback((slideIndex: number, behavior: ScrollBehavior) => {
    const track = trackRef.current;
    const slide = track?.children[slideIndex] as HTMLElement | undefined;
    if (!track || !slide) return;
    track.scrollTo({
      left: slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2,
      behavior,
    });
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    // Start on the first real photo, not the copy before it.
    scrollToSlide(1, "instant");

    let settleTimer: ReturnType<typeof setTimeout> | undefined;

    const nearestSlide = () => {
      const center = track.scrollLeft + track.clientWidth / 2;
      let nearest = 0;
      let nearestDistance = Infinity;
      Array.from(track.children).forEach((child, i) => {
        const el = child as HTMLElement;
        const distance = Math.abs(el.offsetLeft + el.offsetWidth / 2 - center);
        if (distance < nearestDistance) {
          nearest = i;
          nearestDistance = distance;
        }
      });
      return nearest;
    };

    const settle = () => {
      const slideIndex = nearestSlide();
      if (slideIndex === 0) {
        scrollToSlide(count, "instant");
      } else if (slideIndex === count + 1) {
        scrollToSlide(1, "instant");
      }
    };

    const onScroll = () => {
      const slideIndex = nearestSlide();
      setActive((slideIndex - 1 + count) % count);
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, SETTLE_MS);
    };

    const onResize = () => scrollToSlide(nearestSlide(), "instant");

    track.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(settleTimer);
      track.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [count, scrollToSlide]);

  return (
    <div>
      <div
        ref={trackRef}
        role="region"
        aria-roledescription="carousel"
        aria-label="VW bus photos"
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((photo, i) => {
          const isCopy = i === 0 || i === count + 1;
          return (
            <div
              key={`${i}-${photo.src}`}
              aria-hidden={isCopy || undefined}
              className="relative aspect-[16/9] w-[82%] shrink-0 snap-center snap-always overflow-hidden rounded-md first:ml-[9%] last:mr-[9%]"
            >
              <Image
                src={photo.src}
                alt={isCopy ? "" : photo.alt}
                fill
                className="object-cover"
                sizes="82vw"
              />
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex justify-center gap-2">
        {photos.map((photo, i) => (
          <button
            key={photo.src}
            type="button"
            aria-label={`Show photo ${i + 1} of ${count}`}
            aria-current={i === active || undefined}
            onClick={() => scrollToSlide(i + 1, "smooth")}
            className={`h-2 w-2 cursor-pointer rounded-full transition-colors ${
              i === active ? "bg-burgundy" : "bg-gray/30"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
