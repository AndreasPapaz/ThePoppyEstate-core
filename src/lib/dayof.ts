/**
 * Day-of wedding timeline: pure scheduling logic for /dayof-itinerary and its
 * staff view. No React, no browser APIs. Every time is "wedding-day minutes":
 * minutes since midnight on the wedding day, so 12:30am after the party is 1470.
 *
 * The timeline is a template of rows, each a fixed offset from either the start
 * time or the end time (events are estimated at 7 hours; staff may set another
 * length). The gap between the two groups is the open dance floor, so custom
 * events only ever change how long people dance.
 *
 * Staff can also add their own events, edit or hide any row, choose who sees
 * each row (everyone or staff only), shift the whole day and add notes. Every row,
 * including the behind-the-scenes ones (bar closes, venue access…), is shown to
 * everyone unless staff make it staff-only. Anything staff-only is dropped from
 * couple links (see `coupleChoices`).
 */
import { z } from "zod";
import { dateSchema, toHHMM, type RawSearchParams, type TourDate } from "@/lib/itinerary";

// ─── Types ───────────────────────────────────────────────────────────────────

export type EventType = "ceremony" | "reception";
export type Service = "plated" | "buffet";
/** Who a row is for: the couple sees only "couple" rows; staff see both. */
export type Audience = "couple" | "staff";
export type DayOfMode = Audience;

export type CustomEvent = {
  id: string;
  description: string;
  /** Wedding-day minutes. */
  time: number;
  /** Minutes; 0 means a point in time that moves nothing. */
  duration: number;
  /** "couple": the couple's own moment (`ev`). "staff": an event staff added (`sev`). */
  source: "couple" | "staff";
  /** Who sees it. The couple's own moments are always "couple". */
  audience: Audience;
  /** Staff note, e.g. "Ashley: prep gifts". Staff only: never in couple links. */
  note?: string;
};

export type DayOfChoices = {
  eventType: EventType;
  /** Wedding-day minutes. */
  start: number;
  service: Service;
  rehearsal: boolean;
  date: TourDate | null;
  names: string | null;
  events: CustomEvent[];
  /** Staff-chosen venue access time; null means the default. Never in couple links. */
  access: number | null;
  /** Staff edits to rows, by row id. Edits to rows everyone sees travel in couple links too. */
  overrides: Record<string, RowOverride>;
  /** Event length in minutes (staff-set; EVENT_MINUTES by default). */
  length: number;
  /** Notes shown under the timeline to everyone. */
  notes: string | null;
  /** Notes only staff see. Never in couple links. */
  staffNotes: string | null;
  /** Rehearsal time (wedding-day minutes on the rehearsal day), when staff set one. */
  rehearsalTime: number | null;
  /** Rehearsal details shown to everyone. */
  rehearsalNotes: string | null;
};

/** A staff edit to one row. A time pins just that row; an audience changes who sees it. */
export type RowOverride = { label?: string; time?: number; hidden?: boolean; audience?: Audience; note?: string };

type TemplateRow = {
  id: string;
  label: string;
  /** Minutes from the ceremony start ("start" anchor) or from the party's end ("end" anchor). */
  offset: number;
  anchor: "start" | "end";
  audience: Audience;
  kind: "row" | "note";
  services?: Service[];
  eventTypes?: EventType[];
  /** Label used for reception-only events, when it differs. */
  receptionLabel?: string;
};

export type TimelineRow = {
  key: string;
  label: string;
  time: number;
  kind: "row" | "note";
  audience: Audience;
  /** Set for added events (the couple's moments and staff events). */
  custom: CustomEvent | null;
  /** True for rows staff edit through overrides (template rows, venue access, vendors). */
  editable: boolean;
  /** True when a staff edit changed this row's label, time or audience. */
  edited: boolean;
  /** Who sees this row by default, before any staff edit (for the edit form's reset). */
  defaultAudience: Audience;
  /** Staff note on this row, e.g. "Nathan: Stock liquor room". Only set in staff mode. */
  note: string | null;
};

export type RejectionReason = "after-end" | "no-fit";
export type Rejection = { event: CustomEvent; reason: RejectionReason };

export type Timeline = {
  rows: TimelineRow[];
  start: number;
  end: number;
  danceStart: number;
  lastCall: number;
  dancingMinutes: number;
  /** True when less than MIN_DANCING_MINUTES of open dancing remain. */
  shortDancing: boolean;
  /** Custom events left out of the timeline, and why. */
  rejected: Rejection[];
  /** Resolved venue access time (staff mode only). */
  access: number | null;
  /** Rows staff removed, for the restore list (filtered to the mode's audience). */
  removed: { key: string; label: string }[];
  /** Event length in minutes. */
  length: number;
};

// ─── Constants ───────────────────────────────────────────────────────────────

/** Events are estimated at 7 hours. Couples can't change it; staff can (LENGTH_*). */
export const EVENT_HOURS = 7;
export const EVENT_MINUTES = EVENT_HOURS * 60;
export const LENGTH_MIN = 5 * 60;
export const LENGTH_MAX = 12 * 60;
export const LENGTH_STEP = 30;
/** Staff events may run longer than the couple's moments. */
export const MAX_STAFF_EVENTS = 20;
export const MAX_STAFF_EVENT_DURATION = 180;
export const MAX_NOTES = 600;
/** A staff note on one row or event. */
export const MAX_ROW_NOTE = 200;
/** Rows outside the template (venue access, vendor arrival) that staff can still edit, hide or make staff-only. */
export const STAFF_ROW_IDS = ["access", "vendors"] as const;
export const START_EARLIEST = 10 * 60;
export const START_LATEST = 18 * 60;
export const TIME_STEP = 5;
export const MIN_DANCING_MINUTES = 90;
export const MAX_EVENTS = 8;
export const MAX_DESCRIPTION = 60;
export const MAX_EVENT_DURATION = 60;
export const MAX_NAMES = 60;
export const MAX_ROW_LABEL = 80;
/** Clock times before this are read as after midnight (the party's tail). */
export const DAY_BOUNDARY = 6 * 60;
export const ACCESS_EARLIEST = 8 * 60;
export const ACCESS_STEP = 30;
export const ACCESS_DEFAULT = 12 * 60;
/** Reception-only events skip the 30-minute ceremony. */
const CEREMONY_LENGTH = 30;

export const DEFAULT_CHOICES: DayOfChoices = {
  eventType: "ceremony",
  start: 17 * 60,
  service: "plated",
  rehearsal: false,
  date: null,
  names: null,
  events: [],
  access: null,
  overrides: {},
  length: EVENT_MINUTES,
  notes: null,
  staffNotes: null,
  rehearsalTime: null,
  rehearsalNotes: null,
};

// ─── Template ────────────────────────────────────────────────────────────────
// Offsets copied from the Plated and Buffet "Day of Schedule" templates, with
// the ceremony at offset 0. Edit wording or timing here.

export const TEMPLATE: readonly TemplateRow[] = [
  { id: "ceremony", label: "Ceremony onsite", offset: 0, anchor: "start", audience: "couple", kind: "row", eventTypes: ["ceremony"] },
  {
    id: "cocktail",
    label: "Ceremony ends + cocktail hour begins",
    receptionLabel: "Guests arrive + cocktail hour begins",
    offset: 30,
    anchor: "start",
    audience: "couple",
    kind: "row",
  },
  { id: "suite", label: "Plate of apps + drink of choice in bridal suite for couple", offset: 30, anchor: "start", audience: "couple", kind: "note" },
  { id: "bar-call", label: "15 minute call for cocktail hour bar", offset: 75, anchor: "start", audience: "couple", kind: "row" },
  { id: "upstairs", label: "Cocktail hour ends, DJ invites guests upstairs", offset: 90, anchor: "start", audience: "couple", kind: "row" },
  { id: "seated", label: "Guests seated upstairs, wedding party gets ready for introductions", offset: 105, anchor: "start", audience: "couple", kind: "row" },
  { id: "bar-closes-dinner", label: "Bar closes", offset: 105, anchor: "start", audience: "couple", kind: "note" },
  { id: "salads-preset", label: "Salads pre-set", offset: 105, anchor: "start", audience: "couple", kind: "note", services: ["plated"] },
  { id: "intros", label: "Wedding party + family introductions", offset: 110, anchor: "start", audience: "couple", kind: "row" },
  { id: "cake", label: "Cake cutting", offset: 115, anchor: "start", audience: "couple", kind: "row" },
  { id: "toast", label: "Welcome toast + blessing", offset: 120, anchor: "start", audience: "couple", kind: "row" },
  { id: "salads-cleared", label: "Salads cleared", offset: 125, anchor: "start", audience: "couple", kind: "row", services: ["plated"] },
  {
    id: "buffet",
    label: "Tables dismissed to buffet in numerical order, starting with head table",
    offset: 125,
    anchor: "start",
    audience: "couple",
    kind: "row",
    services: ["buffet"],
  },
  { id: "entrees", label: "Entrees served", offset: 135, anchor: "start", audience: "couple", kind: "row", services: ["plated"] },
  { id: "speeches-buffet", label: "After last table goes through buffet, speeches", offset: 150, anchor: "start", audience: "couple", kind: "row", services: ["buffet"] },
  { id: "speeches-plated", label: "After last table is plated, speeches", offset: 155, anchor: "start", audience: "couple", kind: "row", services: ["plated"] },
  { id: "downstairs", label: "Guests invited back downstairs for dancing, dessert + coffee", offset: 165, anchor: "start", audience: "couple", kind: "row" },
  { id: "bar-reopens", label: "Bar reopens", offset: 165, anchor: "start", audience: "couple", kind: "note" },
  { id: "first-dance", label: "First dance", offset: 180, anchor: "start", audience: "couple", kind: "row" },
  { id: "father-daughter", label: "Father/daughter dance", offset: 180, anchor: "start", audience: "couple", kind: "note" },
  { id: "mother-son", label: "Mother/son dance", offset: 180, anchor: "start", audience: "couple", kind: "note" },
  { id: "dance", label: "Open dance floor", offset: 195, anchor: "start", audience: "couple", kind: "row" },
  { id: "last-call", label: "Last call for bar", offset: -30, anchor: "end", audience: "couple", kind: "row" },
  { id: "bar-closes", label: "Bar closes", offset: -15, anchor: "end", audience: "couple", kind: "row" },
  { id: "party-over", label: "Party is over!", offset: 0, anchor: "end", audience: "couple", kind: "row" },
  { id: "tpe-closes", label: "TPE closes", offset: 60, anchor: "end", audience: "couple", kind: "row" },
];

// ─── Time helpers ────────────────────────────────────────────────────────────

/** Wedding-day minutes → "5:00pm", "12:00am" (wraps past midnight). */
export function formatDayOfTime(minutes: number): string {
  const wrapped = ((minutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")}${h24 < 12 ? "am" : "pm"}`;
}

/** Minutes → "3h 15m". */
export function formatDuration(minutes: number): string {
  const safe = Math.max(0, minutes);
  return `${Math.floor(safe / 60)}h ${safe % 60}m`;
}

/** Wedding-day minutes → clock "HH:MM" (wraps past midnight). */
export function toClock(minutes: number): string {
  return toHHMM(((minutes % 1440) + 1440) % 1440);
}

/** "HH:MM" → minutes since midnight, or null. */
function parseClock(value: string | undefined): number | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec((value ?? "").trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** "HH:MM" clock time → wedding-day minutes (early-morning times count as after midnight). */
export function clockToDayMinutes(value: string | undefined): number | null {
  const m = parseClock(value);
  if (m === null) return null;
  return m < DAY_BOUNDARY ? m + 1440 : m;
}

/** Every allowed start time, in wedding-day minutes. */
export function startOptions(): number[] {
  const out: number[] = [];
  for (let t = START_EARLIEST; t <= START_LATEST; t += TIME_STEP) out.push(t);
  return out;
}

export function isValidStart(minutes: number): boolean {
  return Number.isInteger(minutes) && minutes >= START_EARLIEST && minutes <= START_LATEST && minutes % TIME_STEP === 0;
}

/** Event lengths staff can choose, in minutes. */
export function lengthOptions(): number[] {
  const out: number[] = [];
  for (let m = LENGTH_MIN; m <= LENGTH_MAX; m += LENGTH_STEP) out.push(m);
  return out;
}

export function isValidLength(minutes: number): boolean {
  return Number.isInteger(minutes) && minutes >= LENGTH_MIN && minutes <= LENGTH_MAX && minutes % LENGTH_STEP === 0;
}

/** 420 → "7-hour", 450 → "7½-hour". */
export function formatLength(minutes: number): string {
  const h = Math.floor(minutes / 60);
  return `${h}${minutes % 60 ? "½" : ""}-hour`;
}

/** Venue access times staff can choose: from 8:00am up to (not including) the start. */
export function accessOptions(start: number): number[] {
  const out: number[] = [];
  for (let t = ACCESS_EARLIEST; t < start; t += ACCESS_STEP) out.push(t);
  return out;
}

/** The venue access time to use: the staff choice when valid, else 12:00pm, else the earliest option. */
export function resolveAccess(access: number | null, start: number): number {
  const options = accessOptions(start);
  if (access !== null && options.includes(access)) return access;
  if (options.includes(ACCESS_DEFAULT)) return ACCESS_DEFAULT;
  return options[0] ?? ACCESS_EARLIEST;
}

// ─── Building the timeline ───────────────────────────────────────────────────

type Working = { order: number; row: TemplateRow; label: string; time: number };

/**
 * Build the wedding-day timeline. Custom events with a duration placed between
 * the start and the open dance floor push every later start-anchored row (up to
 * and including the dance floor) later; events during dancing take time from
 * dancing; everything else is a note that moves nothing. Events that fall after
 * the party ends, or that would leave less than no dancing, are rejected.
 */
export function buildTimeline(choices: DayOfChoices, mode: DayOfMode = "couple"): Timeline {
  const { eventType, start, service } = choices;
  const length = isValidLength(choices.length) ? choices.length : EVENT_MINUTES;
  const end = start + length;

  const working: Working[] = TEMPLATE.filter(
    (r) => (!r.services || r.services.includes(service)) && (!r.eventTypes || r.eventTypes.includes(eventType)),
  ).map((row, order) => {
    const reception = eventType === "reception";
    const offset = row.anchor === "start" && reception ? row.offset - CEREMONY_LENGTH : row.offset;
    return {
      order,
      row,
      label: reception && row.receptionLabel ? row.receptionLabel : row.label,
      time: (row.anchor === "start" ? start : end) + offset,
    };
  });

  const dance = working.find((w) => w.row.id === "dance")!;
  const lastCall = working.find((w) => w.row.id === "last-call")!.time;

  const sorted = [...choices.events].sort((a, b) => a.time - b.time);
  const accepted: CustomEvent[] = [];
  const rejected: Rejection[] = [];
  let duringDancing = 0;

  for (const ev of sorted) {
    if (ev.time > end) {
      rejected.push({ event: ev, reason: "after-end" });
      continue;
    }
    if (ev.duration > 0 && ev.time >= start && ev.time < dance.time) {
      if (lastCall - (dance.time + ev.duration) - duringDancing < 0) {
        rejected.push({ event: ev, reason: "no-fit" });
        continue;
      }
      for (const w of working) if (w.row.anchor === "start" && w.time >= ev.time) w.time += ev.duration;
    } else if (ev.duration > 0 && ev.time >= dance.time && ev.time < lastCall) {
      if (lastCall - dance.time - duringDancing - ev.duration < 0) {
        rejected.push({ event: ev, reason: "no-fit" });
        continue;
      }
      duringDancing += ev.duration;
    }
    accepted.push(ev);
  }

  // Staff edits apply last: a pinned time replaces the computed one without moving
  // anything else, so custom-event placement above is unaffected by pins.
  const access = resolveAccess(choices.access, start);
  const base: { key: string; label: string; time: number; kind: "row" | "note"; audience: Audience; order: number }[] = [
    { key: "access", label: "Venue access begins", time: access, kind: "row", audience: defaultRowAudience("access"), order: -2 },
    { key: "vendors", label: "Vendor arrival TBD", time: access, kind: "note", audience: defaultRowAudience("vendors"), order: -1 },
    ...working.map((w) => ({ key: w.row.id, label: w.label, time: w.time, kind: w.row.kind, audience: w.row.audience, order: w.order })),
  ];
  const removed: { key: string; label: string }[] = [];
  // Sort key: time, then added events before template rows, then template order.
  const keyed: { row: TimelineRow; rank: number; order: number }[] = [];
  for (const b of base) {
    const ov = choices.overrides[b.key];
    const audience = ov?.audience ?? b.audience;
    if (ov?.hidden) {
      if (mode === "staff" || audience === "couple") removed.push({ key: b.key, label: ov.label ?? b.label });
      continue;
    }
    keyed.push({
      row: {
        key: b.key,
        label: ov?.label ?? b.label,
        time: ov?.time ?? b.time,
        kind: b.kind,
        audience,
        custom: null,
        editable: true,
        edited: ov?.time !== undefined || ov?.label !== undefined || (ov?.audience !== undefined && ov.audience !== b.audience),
        defaultAudience: b.audience,
        note: mode === "staff" ? (ov?.note ?? null) : null,
      },
      rank: 1,
      order: b.order,
    });
  }
  accepted.forEach((ev, i) =>
    keyed.push({
      row: {
        key: `custom-${ev.id}`,
        label: ev.description,
        time: ev.time,
        kind: "row",
        audience: ev.audience,
        custom: ev,
        editable: false,
        edited: false,
        defaultAudience: ev.audience,
        note: mode === "staff" ? (ev.note ?? null) : null,
      },
      rank: 0,
      order: i,
    }),
  );

  const rows = keyed
    .filter((k) => mode === "staff" || k.row.audience === "couple")
    .sort((a, b) => a.row.time - b.row.time || a.rank - b.rank || a.order - b.order)
    .map((k) => k.row);

  // Dancing runs between the final (possibly pinned) dance floor and last call.
  const danceStart = choices.overrides.dance?.time ?? dance.time;
  const finalLastCall = choices.overrides["last-call"]?.time ?? lastCall;
  const dancingMinutes = finalLastCall - danceStart - duringDancing;
  return {
    rows,
    start,
    end,
    danceStart,
    lastCall: finalLastCall,
    dancingMinutes,
    shortDancing: dancingMinutes < MIN_DANCING_MINUTES,
    rejected,
    access: mode === "staff" ? access : null,
    removed,
    length,
  };
}

/** Why a new or edited event can't go in the timeline, or null when it fits. */
export function checkEvent(choices: DayOfChoices, ev: CustomEvent): RejectionReason | null {
  const events = [...choices.events.filter((e) => e.id !== ev.id), ev];
  const result = buildTimeline({ ...choices, events });
  return result.rejected.find((r) => r.event.id === ev.id)?.reason ?? null;
}

// ─── Custom event validation ─────────────────────────────────────────────────

/** A couple's moment runs up to MAX_EVENT_DURATION; staff events up to MAX_STAFF_EVENT_DURATION. */
export function isValidDuration(minutes: number, max: number = MAX_EVENT_DURATION): boolean {
  return Number.isInteger(minutes) && (minutes === 0 || (minutes >= TIME_STEP && minutes <= max && minutes % TIME_STEP === 0));
}

export function isValidEventTime(minutes: number): boolean {
  return Number.isInteger(minutes) && minutes >= DAY_BOUNDARY && minutes < DAY_BOUNDARY + 1440 && minutes % TIME_STEP === 0;
}

/** Trimmed description, or null when empty or too long. */
export function cleanDescription(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length >= 1 && trimmed.length <= MAX_DESCRIPTION ? trimmed : null;
}

/** Trimmed notes cut to MAX_NOTES, or null when empty. */
export function cleanNotes(value: string | undefined | null): string | null {
  const trimmed = (value ?? "").trim().slice(0, MAX_NOTES).trim();
  return trimmed || null;
}

// ─── Whole-timeline edits (staff) ────────────────────────────────────────────

/**
 * Move the whole day earlier or later: the start, every added event, every pinned
 * row, venue access and the rehearsal time. Null when the result would leave the
 * allowed start times or push an event off the wedding day.
 */
export function shiftTimeline(choices: DayOfChoices, delta: number): DayOfChoices | null {
  const start = choices.start + delta;
  if (!isValidStart(start)) return null;
  const events = choices.events.map((e) => ({ ...e, time: e.time + delta }));
  if (events.some((e) => !isValidEventTime(e.time))) return null;
  const overrides: Record<string, RowOverride> = {};
  for (const [id, ov] of Object.entries(choices.overrides)) {
    if (ov.time !== undefined && !isValidEventTime(ov.time + delta)) return null;
    overrides[id] = ov.time !== undefined ? { ...ov, time: ov.time + delta } : ov;
  }
  const accessShifted = choices.access === null ? null : choices.access + delta;
  const access = accessShifted !== null && accessOptions(start).includes(accessShifted) ? accessShifted : choices.access;
  return { ...choices, start, events, overrides, access: accessOptions(start).includes(access ?? -1) ? access : null };
}

/**
 * What a couple may see: drops staff-only events (which never have a length, so
 * dropping them moves nothing), staff notes, venue access and
 * edits to staff-only rows. A row staff made visible to everyone keeps a pinned
 * time, so the couple sees the same time staff do.
 */
/** Who sees a row before any staff edit: every template row, venue access and vendor arrival default to everyone. */
export function defaultRowAudience(id: string): Audience {
  return TEMPLATE.find((r) => r.id === id)?.audience ?? "couple";
}

export function coupleChoices(choices: DayOfChoices): DayOfChoices {
  const staffRows = buildTimeline(choices, "staff");
  const overrides: Record<string, RowOverride> = {};
  for (const [id, ov] of Object.entries(choices.overrides)) {
    const defaultAudience = defaultRowAudience(id);
    const audience = ov.audience ?? defaultAudience;
    if (audience === "staff") {
      // A row couples normally see that staff made staff-only: tell the couple's
      // link to leave it out, without carrying its edits or note.
      if (defaultAudience === "couple") overrides[id] = { hidden: true };
      continue;
    }
    const kept = { ...ov };
    delete kept.note;
    if ((id === "access" || id === "vendors") && kept.time === undefined) {
      kept.time = staffRows.rows.find((r) => r.key === id)?.time ?? resolveAccess(choices.access, choices.start);
    }
    if (kept.label !== undefined || kept.time !== undefined || kept.hidden || kept.audience !== undefined) overrides[id] = kept;
  }
  // Couples see venue access and vendor arrival, but their links carry no access
  // time: pin these rows to the time staff chose when it isn't the default.
  for (const id of STAFF_ROW_IDS) {
    if (choices.overrides[id]) continue;
    const time = staffRows.rows.find((r) => r.key === id)?.time;
    if (time !== undefined && time !== resolveAccess(null, choices.start)) overrides[id] = { time };
  }
  return {
    ...choices,
    events: choices.events.filter((e) => e.audience === "couple").map(({ note: _note, ...e }) => (void _note, e)),
    overrides,
    access: null,
    staffNotes: null,
  };
}

// ─── Wedding and rehearsal dates ─────────────────────────────────────────────

export function parseDate(value: string | undefined): TourDate | null {
  const parsed = dateSchema.safeParse(value ?? "");
  return parsed.success ? parsed.data : null;
}

/** The day before the wedding. */
export function rehearsalDate(date: TourDate): TourDate | null {
  const [y, m, d] = date.iso.split("-").map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1));
  return parseDate(prev.toISOString().slice(0, 10));
}

// ─── Link parameters ─────────────────────────────────────────────────────────

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const all = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

const eventTypeSchema = z.enum(["ceremony", "reception"]);
const serviceSchema = z.enum(["plated", "buffet"]);

/** Parse one `ev` value, "HH:MM~minutes~description" (a couple's moment). Returns null when any part is invalid. */
export function parseEventParam(value: string, id: string): CustomEvent | null {
  const a = value.indexOf("~");
  const b = a < 0 ? -1 : value.indexOf("~", a + 1);
  if (a < 0 || b < 0) return null;
  const time = clockToDayMinutes(value.slice(0, a));
  const durationText = value.slice(a + 1, b).trim();
  const duration = /^\d{1,3}$/.test(durationText) ? Number(durationText) : NaN;
  const description = cleanDescription(value.slice(b + 1));
  if (time === null || !isValidEventTime(time) || !isValidDuration(duration) || description === null) return null;
  return { id, description, time, duration, source: "couple", audience: "couple" };
}

/** Parse one `sev` value, "HH:MM~minutes~all|staff~description" (a staff event). Null when invalid. */
export function parseStaffEventParam(value: string, id: string): CustomEvent | null {
  const parts = value.split("~");
  if (parts.length < 4) return null;
  const [clock, durationText, vis] = parts;
  const time = clockToDayMinutes(clock);
  const duration = /^\d{1,3}$/.test(durationText.trim()) ? Number(durationText.trim()) : NaN;
  const description = cleanDescription(parts.slice(3).join("~"));
  if (vis !== "all" && vis !== "staff") return null;
  // Staff-only events are points in time: one with a length would move the couple's
  // rows on the staff page but not in the couple's link, so the two would disagree.
  if (vis === "staff" && duration !== 0) return null;
  if (time === null || !isValidEventTime(time) || !isValidDuration(duration, MAX_STAFF_EVENT_DURATION) || description === null) return null;
  return { id, description, time, duration, source: "staff", audience: vis === "all" ? "couple" : "staff" };
}

/**
 * Turn raw link params into safe timeline choices. Never throws: each value
 * falls back to its default on its own. `access` is read only for staff. A
 * `hours` value from older links is ignored: every event is 7 hours.
 */
export function parseDayOfParams(raw: RawSearchParams, mode: DayOfMode = "couple"): DayOfChoices {
  const eventType = eventTypeSchema.safeParse(first(raw.type));
  const service = serviceSchema.safeParse(first(raw.service));
  const startRaw = parseClock(first(raw.start));
  const names = (first(raw.names) ?? "").trim().slice(0, MAX_NAMES).trim();

  const events: CustomEvent[] = [];
  all(raw.ev).forEach((value, i) => {
    if (events.length >= MAX_EVENTS) return;
    const ev = parseEventParam(value, `ev${i}`);
    if (ev) events.push(ev);
  });
  let staffEvents = 0;
  all(raw.sev).forEach((value, i) => {
    if (staffEvents >= MAX_STAFF_EVENTS) return;
    const ev = parseStaffEventParam(value, `sev${i}`);
    // A couple never receives staff-only events, even from a hand-edited link.
    if (ev && (mode === "staff" || ev.audience === "couple")) {
      events.push(ev);
      staffEvents++;
    }
  });

  let access: number | null = null;
  if (mode === "staff") {
    const a = parseClock(first(raw.access));
    if (a !== null && a >= ACCESS_EARLIEST && a % ACCESS_STEP === 0) access = a;
  }

  const overrides: Record<string, RowOverride> = {};
  const rowIds = new Set<string>([...TEMPLATE.map((r) => r.id), ...STAFF_ROW_IDS]);
  for (const value of all(raw.ov)) {
    const parsed = parseOverrideParam(value);
    if (parsed && rowIds.has(parsed.id)) overrides[parsed.id] = { ...overrides[parsed.id], ...parsed.override };
  }
  for (const id of all(raw.hide)) {
    if (rowIds.has(id.trim())) overrides[id.trim()] = { ...overrides[id.trim()], hidden: true };
  }
  for (const value of all(raw.vis)) {
    const [id, vis] = value.split("~").map((x) => x.trim());
    if (rowIds.has(id) && (vis === "all" || vis === "staff")) overrides[id] = { ...overrides[id], audience: vis === "all" ? "couple" : "staff" };
  }
  // Staff notes on rows ("rowId~text") and on events ("ev3~text", "sev0~text", by position in the link).
  if (mode === "staff") {
    for (const value of all(raw.rn)) {
      const cut = value.indexOf("~");
      if (cut < 0) continue;
      const key = value.slice(0, cut).trim();
      const note = value.slice(cut + 1).trim().slice(0, MAX_ROW_NOTE).trim();
      if (!note) continue;
      if (rowIds.has(key)) overrides[key] = { ...overrides[key], note };
      else {
        const ev = events.find((e) => e.id === key);
        if (ev) ev.note = note;
      }
    }
  }
  // Couples get nothing staff-only: drop edits to rows only staff see.
  if (mode === "couple") {
    for (const id of Object.keys(overrides)) {
      const defaultAudience = defaultRowAudience(id);
      const audience = overrides[id].audience ?? defaultAudience;
      if (audience === "staff") {
        if (defaultAudience === "couple") overrides[id] = { hidden: true };
        else delete overrides[id];
      }
    }
  }

  const lengthText = first(raw.len)?.trim() ?? "";
  const length = /^\d{3}$/.test(lengthText) && isValidLength(Number(lengthText)) ? Number(lengthText) : EVENT_MINUTES;
  const rehearsalTime = clockToDayMinutes(first(raw.rtime));

  return {
    eventType: eventType.success ? eventType.data : DEFAULT_CHOICES.eventType,
    start: startRaw !== null && isValidStart(startRaw) ? startRaw : DEFAULT_CHOICES.start,
    service: service.success ? service.data : DEFAULT_CHOICES.service,
    rehearsal: first(raw.rehearsal) === "1",
    date: parseDate(first(raw.date)),
    names: names || null,
    events,
    access,
    overrides,
    length,
    notes: cleanNotes(first(raw.notes)),
    staffNotes: mode === "staff" ? cleanNotes(first(raw.snotes)) : null,
    rehearsalTime: rehearsalTime !== null && isValidEventTime(rehearsalTime) ? rehearsalTime : null,
    rehearsalNotes: cleanNotes(first(raw.rnotes)),
  };
}

/** Parse one `ov` value, "rowId~HH:MM~label" (time or label may be empty). Null when invalid. */
export function parseOverrideParam(value: string): { id: string; override: RowOverride } | null {
  const a = value.indexOf("~");
  const b = a < 0 ? -1 : value.indexOf("~", a + 1);
  if (a < 0 || b < 0) return null;
  const id = value.slice(0, a).trim();
  const timeText = value.slice(a + 1, b).trim();
  const labelText = value.slice(b + 1).trim();
  const override: RowOverride = {};
  if (timeText) {
    const time = clockToDayMinutes(timeText);
    if (time === null || !isValidEventTime(time)) return null;
    override.time = time;
  }
  if (labelText) {
    if (labelText.length > MAX_ROW_LABEL) return null;
    override.label = labelText;
  }
  if (!id || (override.time === undefined && override.label === undefined)) return null;
  return { id, override };
}

/** The query string (no "?") for a timeline. `access` is included only when asked (staff links). */
export function buildDayOfQuery(choices: DayOfChoices, { includeAccess = false } = {}): string {
  const params: [string, string][] = [
    ["type", choices.eventType],
    ["start", toClock(choices.start)],
    ["service", choices.service],
  ];
  if (choices.rehearsal) params.push(["rehearsal", "1"]);
  if (choices.date) params.push(["date", choices.date.iso]);
  const names = choices.names?.trim();
  if (names) params.push(["names", names]);
  if (choices.length !== EVENT_MINUTES && isValidLength(choices.length)) params.push(["len", String(choices.length)]);
  // Event notes are keyed by the event's position in the link, which is the id it gets when parsed.
  const notes: [string, string][] = [];
  choices.events
    .filter((e) => e.source === "couple")
    .slice(0, MAX_EVENTS)
    .forEach((ev, i) => {
      params.push(["ev", `${toClock(ev.time)}~${ev.duration}~${ev.description}`]);
      if (ev.note) notes.push(["rn", `ev${i}~${ev.note}`]);
    });
  choices.events
    .filter((e) => e.source === "staff")
    .slice(0, MAX_STAFF_EVENTS)
    .forEach((ev, i) => {
      params.push(["sev", `${toClock(ev.time)}~${ev.duration}~${ev.audience === "couple" ? "all" : "staff"}~${ev.description}`]);
      if (ev.note) notes.push(["rn", `sev${i}~${ev.note}`]);
    });
  for (const [id, ov] of Object.entries(choices.overrides)) {
    if (ov.time !== undefined || ov.label !== undefined) {
      params.push(["ov", `${id}~${ov.time !== undefined ? toClock(ov.time) : ""}~${ov.label ?? ""}`]);
    }
  }
  for (const [id, ov] of Object.entries(choices.overrides)) if (ov.hidden) params.push(["hide", id]);
  for (const [id, ov] of Object.entries(choices.overrides)) if (ov.audience) params.push(["vis", `${id}~${ov.audience === "couple" ? "all" : "staff"}`]);
  for (const [id, ov] of Object.entries(choices.overrides)) if (ov.note) params.push(["rn", `${id}~${ov.note}`]);
  params.push(...notes);
  if (choices.notes) params.push(["notes", choices.notes]);
  if (choices.staffNotes) params.push(["snotes", choices.staffNotes]);
  if (choices.rehearsalTime !== null) params.push(["rtime", toClock(choices.rehearsalTime)]);
  if (choices.rehearsalNotes) params.push(["rnotes", choices.rehearsalNotes]);
  if (includeAccess && choices.access !== null) params.push(["access", toClock(choices.access)]);
  // ":" and "~" are legal in a query string; leaving them readable makes links easier to check by eye.
  return params.map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%3A/gi, ":")}`).join("&");
}

/** A couple's shareable link: staff-only content is always dropped. */
export function buildDayOfUrl(origin: string, choices: DayOfChoices, path = "/dayof-itinerary"): string {
  return `${origin.replace(/\/+$/, "")}${path}?${buildDayOfQuery(coupleChoices(choices))}`;
}

/** Read the choices out of a pasted link (full URL or just its query). Null when it isn't parseable. */
export function parseDayOfLink(link: string, mode: DayOfMode = "couple"): DayOfChoices | null {
  const text = link.trim();
  if (!text) return null;
  let search: URLSearchParams;
  try {
    search = text.includes("://") ? new URL(text).searchParams : new URLSearchParams(text.slice(text.indexOf("?") + 1));
  } catch {
    return null;
  }
  const raw: RawSearchParams = {};
  for (const key of new Set(search.keys())) {
    const values = search.getAll(key);
    raw[key] = values.length > 1 ? values : values[0];
  }
  return parseDayOfParams(raw, mode);
}
