import type { TimelineRow } from "@/lib/dayof";

/**
 * The timeline's "line guide": a thin vertical rule running between the time
 * column and the labels, with a dot at each moment. Shared by the builder and
 * the view-only page so both read the same.
 *
 * The rule is drawn on each row (so it runs unbroken through row padding),
 * centered in the 2rem gap after the time column. Dots sit inside each label
 * block, so they line up with the first line of text whatever the row padding.
 */

/** A row: time column, gap, label. The ::before is the line, at time column + half the gap. */
export const timelineRowClass = (custom: boolean) =>
  [
    "relative grid grid-cols-[5.5rem_1fr] gap-x-8 sm:grid-cols-[6.5rem_1fr]",
    "before:absolute before:inset-y-0 before:left-[6.5rem] before:w-px before:bg-burgundy/20 sm:before:left-[7.5rem]",
    // Custom moments: a pink band with an inset edge, so the columns (and the line) don't shift.
    custom ? "my-1 bg-pink/25 py-3 shadow-[inset_4px_0_0_var(--color-pink)]" : "py-2",
  ].join(" ");

/** The label block: positions the dot back on the line. */
export const timelineBodyClass = "relative pl-1";

/** The dot on the line for one row: filled for moments, hollow and small for notes, burgundy with a pink ring for the couple's own. */
export function timelineDotClass(row: Pick<TimelineRow, "kind" | "custom" | "audience">) {
  const couplesOwn = row.custom?.source === "couple";
  const base = "absolute top-[0.45em] -translate-x-1/2 rounded-full";
  // The line sits 1rem left of the label block (half the 2rem gap); absolute offsets ignore the block's padding.
  const at = "left-[-1rem]";
  if (couplesOwn) return `${base} ${at} h-2.5 w-2.5 bg-burgundy ring-4 ring-pink`;
  if (row.kind === "note" && !row.custom) return `${base} ${at} top-[0.55em] h-1.5 w-1.5 border border-burgundy/40 bg-white`;
  if (row.audience === "staff") return `${base} ${at} h-2 w-2 bg-dark-blue/50`;
  return `${base} ${at} h-2 w-2 bg-burgundy/60`;
}
