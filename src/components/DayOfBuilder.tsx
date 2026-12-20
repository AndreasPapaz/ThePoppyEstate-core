"use client";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { Container } from "./Container";
import { timelineBodyClass, timelineDotClass, timelineRowClass } from "./dayofTimelineStyles";
import {
  EVENT_HOURS,
  MAX_ROW_LABEL,
  MAX_DESCRIPTION,
  MAX_EVENTS,
  MAX_EVENT_DURATION,
  TIME_STEP,
  accessOptions,
  buildDayOfQuery,
  buildDayOfUrl,
  buildTimeline,
  checkEvent,
  cleanDescription,
  clockToDayMinutes,
  formatDayOfTime,
  formatDuration,
  isValidEventTime,
  parseDate,
  parseDayOfLink,
  rehearsalDate,
  resolveAccess,
  startOptions,
  toClock,
  type CustomEvent,
  type DayOfChoices,
  type DayOfMode,
  type EventType,
  type RejectionReason,
  type RowOverride,
  type Service,
  type TimelineRow,
} from "@/lib/dayof";

// ─── Styles ──────────────────────────────────────────────────────────────────

const green = "text-[#435245]";
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-burgundy";
const labelClass = `mb-2 block text-label-small font-dm-sans uppercase tracking-[0.2em] ${green}`;
const inputClass = `w-full rounded-none border border-burgundy/30 bg-white px-4 py-3 text-label-medium font-dm-sans text-burgundy ${focusRing}`;
const hintClass = "mt-2 text-body-extra-small font-dm-sans";
const buttonClass = `rounded-full px-6 py-3 text-label-medium font-dm-sans transition-colors ${focusRing} disabled:cursor-not-allowed disabled:opacity-50`;
const primaryButton = `${buttonClass} bg-[#435245] text-white hover:bg-burgundy`;
const secondaryButton = `${buttonClass} border border-[#435245]/40 ${green} hover:border-[#435245]`;
const smallButton = `rounded-full border border-[#435245]/30 px-3 py-1 text-body-extra-small font-dm-sans ${green} hover:border-[#435245] ${focusRing}`;

const durationOptions = Array.from({ length: MAX_EVENT_DURATION / TIME_STEP + 1 }, (_, i) => i * TIME_STEP);

// ─── Copy ────────────────────────────────────────────────────────────────────

const copy = {
  eyebrow: "The Poppy Estate · Day-of timeline",
  heading: (names: string | null) => names ?? "Picture Your Wedding Day",
  intro:
    "Choose your start time, event length and dinner style to see how your day flows. Add your own moments, like a cultural or religious tradition, and the timeline makes room for them.",
  disclaimer: "This is a sample timeline to help you picture your day. Our team will finalize your day-of schedule with you.",
  rehearsal: "Your rehearsal is onsite at The Poppy Estate. We’ll confirm the time with you.",
  dancing: (m: number) => `${formatDuration(m)} of open dancing`,
  shortDancing: (m: number) =>
    `That leaves only ${formatDuration(m)} of dancing. Talk to us about extending your event if you’d like more time on the dance floor.`,
  rejection: (reason: RejectionReason, endLabel: string) =>
    reason === "after-end"
      ? `That’s after your party ends at ${endLabel}.`
      : `That doesn’t fit in a ${EVENT_HOURS}-hour event. Try a shorter length, or talk to us about adding time.`,
  estimate: `Estimated ${EVENT_HOURS}-hour event`,
  limit: `You’ve added the most moments we can show (${MAX_EVENTS}).`,
};

const durationLabel = (m: number) => (m === 0 ? "No set length (a note)" : `${m} minutes`);

// ─── Small pieces ────────────────────────────────────────────────────────────

function Pills<T extends string | number>({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className={labelClass}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={String(o.value)} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={String(o.value)}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="peer sr-only"
            />
            <span
              className={`block rounded-full border px-4 py-2 text-label-medium font-dm-sans transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-burgundy border-[#435245]/40 ${green} hover:border-[#435245] peer-checked:border-[#435245] peer-checked:bg-[#435245] peer-checked:text-white`}
            >
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type EventDraft = { description: string; time: string; duration: number };

/** Form for adding or editing a custom event. Returns the event via onSubmit. */
function EventForm({
  initial,
  submitLabel,
  disabled,
  error,
  onSubmit,
  onCancel,
  dragHandle,
}: {
  initial: EventDraft;
  submitLabel: string;
  disabled?: boolean;
  error: string | null;
  onSubmit: (draft: EventDraft) => void;
  onCancel?: () => void;
  dragHandle?: (draft: EventDraft) => ReactNode;
}) {
  const id = useId();
  const [draft, setDraft] = useState(initial);
  const descriptionOk = cleanDescription(draft.description) !== null;

  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit(draft);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" aria-describedby={error ? `${id}-error` : undefined}>
      <div>
        <label htmlFor={`${id}-desc`} className={labelClass}>
          What&apos;s happening
        </label>
        <input
          id={`${id}-desc`}
          value={draft.description}
          maxLength={MAX_DESCRIPTION}
          placeholder="e.g. Tea ceremony"
          disabled={disabled}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          className={inputClass}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-time`} className={labelClass}>
            Time
          </label>
          <input
            id={`${id}-time`}
            type="time"
            step={TIME_STEP * 60}
            value={draft.time}
            disabled={disabled}
            onChange={(e) => setDraft({ ...draft, time: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={`${id}-dur`} className={labelClass}>
            How long
          </label>
          <select
            id={`${id}-dur`}
            value={draft.duration}
            disabled={disabled}
            onChange={(e) => setDraft({ ...draft, duration: Number(e.target.value) })}
            className={inputClass}
          >
            {durationOptions.map((m) => (
              <option key={m} value={m}>
                {durationLabel(m)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className={`${hintClass} text-burgundy`}>
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={disabled || !descriptionOk || draft.time === ""} className={primaryButton}>
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className={secondaryButton}>
            Cancel
          </button>
        )}
        {dragHandle && !disabled && descriptionOk && dragHandle(draft)}
      </div>
    </form>
  );
}

/** A spot between two rows that an event can be dropped on. */
function DropSlot({ id, time, active }: { id: string; time: number; active: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id, data: { time } });
  if (!active) return null;
  return (
    <li ref={setNodeRef} aria-hidden="true" className="list-none py-1">
      <div className={`h-1 rounded-full transition-colors ${isOver ? "bg-burgundy" : "bg-pink/60"}`} />
    </li>
  );
}

function DragHandle({
  id,
  label,
  data,
  onKeyMove,
}: {
  id: string;
  label: string;
  data: Record<string, unknown>;
  /** Arrow-key moves for keyboard users: -1 is up one row, 1 is down one row. */
  onKeyMove?: (direction: -1 | 1) => void;
}) {
  const { attributes, listeners, setNodeRef } = useDraggable({ id, data });
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      aria-roledescription={onKeyMove ? "movable moment" : attributes["aria-roledescription"]}
      aria-label={onKeyMove ? `${label}. Use the up and down arrow keys to move it.` : label}
      onKeyDown={(e) => {
        if (!onKeyMove || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
        e.preventDefault();
        onKeyMove(e.key === "ArrowUp" ? -1 : 1);
      }}
      className={`touch-none cursor-grab select-none rounded-full border border-dashed border-burgundy/50 px-3 py-1 text-body-extra-small font-dm-sans text-burgundy active:cursor-grabbing ${focusRing}`}
    >
      <span aria-hidden="true">⠿ </span>Drag
    </button>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────

const NEW_ID = "new-event";

/** Screen-reader messages for pointer dragging, in plain words instead of ids. */
const announcements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${active.data.current?.label ?? "your moment"}.`,
  onDragOver: ({ active, over }) =>
    over ? `${active.data.current?.label ?? "Your moment"} would start at ${formatDayOfTime(over.data.current?.time)}.` : undefined,
  onDragEnd: ({ active, over }) =>
    over ? `Placed ${active.data.current?.label ?? "your moment"} at ${formatDayOfTime(over.data.current?.time)}.` : `Dropped ${active.data.current?.label ?? "your moment"} outside the timeline.`,
  onDragCancel: ({ active }) => `Stopped moving ${active.data.current?.label ?? "your moment"}.`,
};
const emptyDraft: EventDraft = { description: "", time: "", duration: 0 };

export function DayOfBuilder({ initial, mode }: { initial: DayOfChoices; mode: DayOfMode }) {
  const [choices, setChoices] = useState<DayOfChoices>(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string | null>>({});
  const [addFormKey, setAddFormKey] = useState(0);
  const [dragging, setDragging] = useState<{ id: string; label: string } | null>(null);
  const [copied, setCopied] = useState<"edit" | "view" | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [editingRow, setEditingRow] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");
  const [pasteError, setPasteError] = useState<string | null>(null);
  const nextId = useRef(0);
  const staff = mode === "staff";

  const set = (patch: Partial<DayOfChoices>) => setChoices((c) => ({ ...c, ...patch }));

  const timeline = useMemo(() => buildTimeline(choices, mode), [choices, mode]);
  // While an existing event is dragged, each drop slot takes the time its row would
  // have without that event, so dropping "before Salads cleared" means the time
  // salads would otherwise be cleared.
  const slotTimes = useMemo(() => {
    const draggedId = dragging && dragging.id !== NEW_ID ? dragging.id : null;
    const basis = draggedId ? buildTimeline({ ...choices, events: choices.events.filter((e) => e.id !== draggedId) }, mode) : timeline;
    return new Map(basis.rows.map((r) => [r.key, r.time]));
  }, [choices, dragging, mode, timeline]);
  const endLabel = formatDayOfTime(timeline.end);

  // Mirror every choice into the address bar so the page can be bookmarked or shared.
  useEffect(() => {
    const query = buildDayOfQuery(choices, { includeAccess: staff });
    window.history.replaceState(null, "", `${window.location.pathname}?${query}`);
  }, [choices, staff]);

  // Pointer covers mouse, pen and touch. Keyboard moves are handled by the drag
  // handle itself (moveByKey), one row per arrow press.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  function newId() {
    nextId.current += 1;
    // Links use "ev0", "ev1"…; a different prefix keeps new ids from colliding with them.
    return `c${nextId.current}`;
  }

  /** Validate and save an event; returns an error message or null. */
  function saveEvent(ev: CustomEvent): string | null {
    const reason = checkEvent(choices, ev);
    if (reason) return copy.rejection(reason, endLabel);
    setChoices((c) => {
      const exists = c.events.some((e) => e.id === ev.id);
      return { ...c, events: exists ? c.events.map((e) => (e.id === ev.id ? ev : e)) : [...c.events, ev] };
    });
    return null;
  }

  function fromDraft(draft: EventDraft, id: string, time?: number): CustomEvent | string {
    const description = cleanDescription(draft.description);
    if (!description) return `Describe the moment in 1 to ${MAX_DESCRIPTION} characters.`;
    const minutes = time ?? clockToDayMinutes(draft.time);
    if (minutes === null || !isValidEventTime(minutes)) return "Choose a time in 5-minute steps, like 7:05pm.";
    return { id, description, time: minutes, duration: draft.duration };
  }

  function submitDraft(key: string, draft: EventDraft, id: string) {
    const ev = fromDraft(draft, id);
    const error = typeof ev === "string" ? ev : saveEvent(ev);
    setFormErrors((e) => ({ ...e, [key]: error }));
    if (!error) {
      if (key === NEW_ID) setAddFormKey((k) => k + 1);
      else setEditing(null);
    }
  }

  function onDragStart(e: DragStartEvent) {
    setDragging({ id: String(e.active.id), label: String(e.active.data.current?.label ?? "") });
  }

  function onDragEnd(e: DragEndEvent) {
    setDragging(null);
    const time = e.over?.data.current?.time as number | undefined;
    if (time === undefined) return;
    const draft = e.active.data.current?.draft as EventDraft | undefined;
    const id = String(e.active.id);
    if (id === NEW_ID && draft) {
      const ev = fromDraft(draft, newId(), time);
      const error = typeof ev === "string" ? ev : saveEvent(ev);
      setFormErrors((errs) => ({ ...errs, [NEW_ID]: error }));
      if (!error) setAddFormKey((k) => k + 1);
      return;
    }
    const existing = choices.events.find((ev) => ev.id === id);
    if (existing) {
      const error = saveEvent({ ...existing, time });
      setFormErrors((errs) => ({ ...errs, [id]: error }));
      if (error) setEditing(id);
    }
  }

  /** Move an existing event one row up or down; announces the new time. */
  function moveByKey(id: string, direction: -1 | 1) {
    const ev = choices.events.find((e) => e.id === id);
    if (!ev) return;
    const others = buildTimeline({ ...choices, events: choices.events.filter((e) => e.id !== id) }, mode).rows;
    const target =
      direction === -1 ? others.filter((r) => r.time < ev.time).at(-1)?.time : others.find((r) => r.time > ev.time)?.time;
    if (target === undefined) return;
    const error = saveEvent({ ...ev, time: target });
    setFormErrors((errs) => ({ ...errs, [id]: error }));
    setAnnouncement(error ?? `${ev.description} moved to ${formatDayOfTime(target)}.`);
  }

  /** Apply a staff edit to one template row; null clears it. Empty edits are dropped. */
  function setOverride(id: string, next: RowOverride | null) {
    setChoices((c) => {
      const overrides = { ...c.overrides };
      if (next && (next.hidden || next.label !== undefined || next.time !== undefined)) overrides[id] = next;
      else delete overrides[id];
      return { ...c, overrides };
    });
  }

  /** Save a row's label and time from the edit form; returns an error message or null. */
  function saveRow(row: TimelineRow, label: string, time: string): string | null {
    const trimmed = label.trim();
    if (!trimmed) return "Give the row a label.";
    if (trimmed.length > MAX_ROW_LABEL) return `Keep the label to ${MAX_ROW_LABEL} characters.`;
    const minutes = clockToDayMinutes(time);
    if (minutes === null || !isValidEventTime(minutes)) return "Choose a time in 5-minute steps.";
    const defaults = buildTimeline({ ...choices, overrides: { ...choices.overrides, [row.key]: {} } }, mode).rows.find((r) => r.key === row.key);
    const current = choices.overrides[row.key] ?? {};
    setOverride(row.key, {
      ...current,
      label: defaults && trimmed === defaults.label ? undefined : trimmed,
      time: defaults && minutes === defaults.time ? undefined : minutes,
    });
    setEditingRow(null);
    return null;
  }

  /** Copy the editable couple link, or the view-only link at /dayof-itinerary/view. Neither carries venue access. */
  async function copyLink(kind: "edit" | "view") {
    const url =
      kind === "view"
        ? `${window.location.origin}/dayof-itinerary/view?${buildDayOfQuery({ ...choices, access: null })}`
        : buildDayOfUrl(window.location.origin, { ...choices, access: null });
    try {
      await navigator.clipboard.writeText(url);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2500);
    } catch {
      window.prompt("Copy this link:", url);
    }
  }

  function openPasted(e: FormEvent) {
    e.preventDefault();
    const parsed = parseDayOfLink(pasted, "staff");
    if (!parsed) {
      setPasteError("That doesn’t look like a day-of timeline link.");
      return;
    }
    setPasteError(null);
    setEditing(null);
    setFormErrors({});
    setChoices({ ...parsed, access: parsed.access ?? choices.access });
  }

  const atLimit = choices.events.length >= MAX_EVENTS;
  const rehearsal = choices.rehearsal ? (choices.date ? rehearsalDate(choices.date) : null) : null;
  const accessChoices = accessOptions(choices.start);
  const isDragging = dragging !== null;

  return (
    <DndContext id="dayof-dnd" accessibility={{ announcements }} sensors={sensors} collisionDetection={closestCenter} measuring={{ droppable: { strategy: MeasuringStrategy.Always } }} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
      {!staff && (
        <section className="pb-10 pt-8 lg:pb-14 lg:pt-14">
          <Container>
            <div className="grid gap-8 border-b border-burgundy/15 pb-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:pb-14">
              <div>
                <p className={`mb-6 text-label-small font-dm-sans uppercase tracking-[0.28em] ${green}`}>
                  {copy.eyebrow}
                </p>
                <h1 className="text-[clamp(2.25rem,9vw,6rem)] font-seriff-condensed font-light leading-[0.95] tracking-[-0.03em] text-burgundy [overflow-wrap:break-word]">
                  {copy.heading(choices.names)}
                </h1>
              </div>
              <div className="lg:pb-2">
                <div className="mb-6 h-px w-24 bg-pink" aria-hidden="true" />
                <p className="max-w-xl text-body-small font-seriff leading-relaxed text-ground">{copy.intro}</p>
              </div>
            </div>
          </Container>
        </section>
      )}

      <section aria-label="Build your timeline" className="pb-20 lg:pb-28">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
            {/* ── Choices ── */}
            <div className="flex flex-col gap-8">
              {staff && (
                <form onSubmit={openPasted} className="border-b border-burgundy/15 pb-8">
                  <label htmlFor="paste-link" className={labelClass}>
                    Open a couple&apos;s link
                  </label>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <input
                      id="paste-link"
                      value={pasted}
                      onChange={(e) => setPasted(e.target.value)}
                      placeholder="https://www.thepoppyestate.com/dayof-itinerary?..."
                      className={`${inputClass} text-body-extra-small`}
                    />
                    <button type="submit" disabled={!pasted.trim()} className={primaryButton}>
                      Open
                    </button>
                  </div>
                  {pasteError && <p role="alert" className={`${hintClass} text-burgundy`}>{pasteError}</p>}
                </form>
              )}

              <Pills<EventType>
                legend="Your event"
                name="type"
                value={choices.eventType}
                options={[
                  { value: "ceremony", label: "Onsite ceremony" },
                  { value: "reception", label: "Reception only" },
                ]}
                onChange={(eventType) => set({ eventType })}
              />

              <div>
                <label htmlFor="start" className={labelClass}>
                  {choices.eventType === "ceremony" ? "Ceremony start time" : "Guest arrival time"}
                </label>
                <select id="start" value={choices.start} onChange={(e) => set({ start: Number(e.target.value) })} className={inputClass}>
                  {startOptions().map((t) => (
                    <option key={t} value={t}>
                      {formatDayOfTime(t)}
                    </option>
                  ))}
                </select>
              </div>

              <Pills<Service>
                legend="Dinner"
                name="service"
                value={choices.service}
                options={[
                  { value: "plated", label: "Plated" },
                  { value: "buffet", label: "Buffet" },
                ]}
                onChange={(service) => set({ service })}
              />

              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="names" className={labelClass}>
                    Your names <span className="normal-case tracking-normal text-ground/60">(optional)</span>
                  </label>
                  <input
                    id="names"
                    value={choices.names ?? ""}
                    maxLength={60}
                    placeholder="Sam & Alex"
                    onChange={(e) => set({ names: e.target.value.trim() ? e.target.value.slice(0, 60) : null })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="date" className={labelClass}>
                    Wedding date <span className="normal-case tracking-normal text-ground/60">(optional)</span>
                  </label>
                  <input
                    id="date"
                    type="date"
                    value={choices.date?.iso ?? ""}
                    onChange={(e) => set({ date: parseDate(e.target.value) })}
                    className={inputClass}
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-3 text-label-medium font-dm-sans text-ground">
                <input
                  type="checkbox"
                  checked={choices.rehearsal}
                  onChange={(e) => set({ rehearsal: e.target.checked })}
                  className={`h-5 w-5 accent-[#435245] ${focusRing}`}
                />
                We&apos;re having a rehearsal the day before
              </label>

              {staff && (
                <div>
                  <label htmlFor="access" className={labelClass}>
                    Venue access <span className="normal-case tracking-normal text-ground/60">(behind the scenes)</span>
                  </label>
                  <select
                    id="access"
                    value={resolveAccess(choices.access, choices.start)}
                    onChange={(e) => set({ access: Number(e.target.value) })}
                    className={inputClass}
                  >
                    {accessChoices.map((t) => (
                      <option key={t} value={t}>
                        {formatDayOfTime(t)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* ── Add a moment ── */}
              <div className="border-t border-burgundy/15 pt-8">
                <h2 className="mb-2 text-display-6 font-seriff text-burgundy">Add your own moment</h2>
                <p className={`mb-5 ${hintClass} text-ground/80`}>
                  Give it a time and, if it takes a while, a length. Then add it, or drag it to the spot you want in your timeline.
                  Moments with a length push the rest of the evening back and shorten the dancing.
                </p>
                {atLimit && <p className={`mb-4 ${hintClass} text-burgundy`}>{copy.limit}</p>}
                <EventForm
                  key={addFormKey}
                  initial={emptyDraft}
                  submitLabel="Add to timeline"
                  disabled={atLimit}
                  error={formErrors[NEW_ID] ?? null}
                  onSubmit={(draft) => submitDraft(NEW_ID, draft, newId())}
                  dragHandle={(draft) => (
                    <DragHandle
                      id={NEW_ID}
                      label={`Drag “${draft.description.trim()}” into your timeline`}
                      data={{ draft, label: draft.description.trim() }}
                    />
                  )}
                />
              </div>
            </div>

            {/* ── Timeline ── */}
            <div>
              {choices.rehearsal && (
                <div className="mb-10 border-b border-burgundy/15 pb-8">
                  <h2 className="text-display-5 font-seriff text-burgundy">Rehearsal day</h2>
                  {rehearsal && <p className="mt-1 text-body-extra-small font-dm-sans italic text-ground/70">{rehearsal.label}</p>}
                  <p className="mt-3 text-body-small font-seriff text-ground">{copy.rehearsal}</p>
                </div>
              )}

              {staff && (
                <div className="mb-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    aria-pressed={editMode}
                    onClick={() => {
                      setEditMode((on) => !on);
                      setEditingRow(null);
                    }}
                    className={editMode ? primaryButton : secondaryButton}
                  >
                    {editMode ? "Done editing" : "Edit timeline"}
                  </button>
                  {Object.keys(choices.overrides).length > 0 && (
                    <button type="button" onClick={() => set({ overrides: {} })} className={smallButton}>
                      Reset all edits
                    </button>
                  )}
                  {editMode && (
                    <p className={`${hintClass} mt-0 w-full text-ground/70`}>
                      Rename, retime or remove any row. A new time moves only that row. Add notes with &ldquo;Add your own moment&rdquo;.
                    </p>
                  )}
                </div>
              )}

              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  {staff && choices.names && <p className={`mb-1 text-label-small font-dm-sans uppercase tracking-[0.2em] ${green}`}>{choices.names}</p>}
                  <h2 className="text-display-5 font-seriff text-burgundy">Wedding day</h2>
                  {choices.date && <p className="mt-1 text-body-extra-small font-dm-sans italic text-ground/70">{choices.date.label}</p>}
                </div>
                <div className="sm:text-right">
                  <p className={`text-label-medium font-dm-sans ${green}`} aria-live="polite">
                    {copy.dancing(timeline.dancingMinutes)}
                  </p>
                  <p className="mt-1 text-body-extra-small font-dm-sans text-ground/70">
                    {copy.estimate}, {formatDayOfTime(timeline.start)} to {endLabel}
                  </p>
                </div>
              </div>

              {timeline.shortDancing && (
                <p role="status" className="mb-6 border-l-4 border-bright-gold bg-butter/50 px-5 py-4 text-body-extra-small font-dm-sans text-ground">
                  {copy.shortDancing(timeline.dancingMinutes)}
                </p>
              )}

              {timeline.rejected.length > 0 && (
                <div role="status" className="mb-6 border-l-4 border-burgundy bg-pink/40 px-5 py-4 text-body-extra-small font-dm-sans text-ground">
                  <p className="mb-2">These moments don&apos;t fit your current choices, so they aren&apos;t shown:</p>
                  <ul className="flex flex-col gap-2">
                    {timeline.rejected.map(({ event, reason }) => (
                      <li key={event.id} className="flex flex-wrap items-center gap-3">
                        <span>
                          {event.description} at {formatDayOfTime(event.time)}: {copy.rejection(reason, endLabel)}
                        </span>
                        <button type="button" className={smallButton} onClick={() => set({ events: choices.events.filter((e) => e.id !== event.id) })}>
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="sr-only" aria-live="polite">
                {announcement}
              </p>

              <ol aria-label="Wedding day timeline" className="border-t border-burgundy/15 pt-4 [&>li:first-of-type]:before:top-4 [&>li:last-of-type]:before:bottom-auto [&>li:last-of-type]:before:h-4">
                {timeline.rows.map((row, i) => (
                  <TimelineItem
                    key={row.key}
                    row={row}
                    slotId={`slot-${i}`}
                    slotTime={slotTimes.get(row.key) ?? row.time}
                    showSlot={isDragging}
                    lifted={!!row.custom && dragging?.id === row.custom.id}
                    staff={staff}
                    editing={editing === row.custom?.id}
                    error={row.custom ? (formErrors[row.custom.id] ?? null) : null}
                    onEdit={() => row.custom && setEditing(row.custom.id)}
                    onCancel={() => {
                      setEditing(null);
                      if (row.custom) setFormErrors((e) => ({ ...e, [row.custom!.id]: null }));
                    }}
                    onRemove={() => row.custom && set({ events: choices.events.filter((e) => e.id !== row.custom!.id) })}
                    onSave={(draft) => row.custom && submitDraft(row.custom.id, draft, row.custom.id)}
                    onKeyMove={(direction) => row.custom && moveByKey(row.custom.id, direction)}
                    rowEdit={
                      staff && editMode && row.editable
                        ? {
                            editing: editingRow === row.key,
                            onStart: () => setEditingRow(row.key),
                            onCancel: () => setEditingRow(null),
                            onSave: (label, time) => saveRow(row, label, time),
                            onRemove: () => setOverride(row.key, { ...choices.overrides[row.key], hidden: true }),
                            onReset: () => setOverride(row.key, null),
                          }
                        : undefined
                    }
                  />
                ))}
              </ol>

              {staff && timeline.removed.length > 0 && (
                <div className="mt-6 border-t border-burgundy/15 pt-4">
                  <p className={labelClass}>Removed rows</p>
                  <ul className="flex flex-col gap-2">
                    {timeline.removed.map((r) => (
                      <li key={r.key} className="flex flex-wrap items-center gap-3 text-body-extra-small font-dm-sans text-ground/80">
                        <span className="line-through">{r.label}</span>
                        <button
                          type="button"
                          className={smallButton}
                          onClick={() => {
                            const { hidden: _hidden, ...rest } = choices.overrides[r.key] ?? {};
                            void _hidden;
                            setOverride(r.key, rest);
                          }}
                        >
                          Restore
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="mt-8 text-body-extra-small font-dm-sans text-ground/70">{copy.disclaimer}</p>

              <div className="mt-6 flex flex-wrap items-center gap-3" aria-live="polite">
                <button type="button" onClick={() => copyLink("edit")} className={primaryButton}>
                  {copied === "edit" ? "Link copied" : staff ? "Copy couple’s link" : "Copy link to this timeline"}
                </button>
                <a
                  href={`${staff ? "/admin/dayof-itinerary/pdf" : "/dayof-itinerary/pdf"}?${buildDayOfQuery(choices, { includeAccess: staff })}`}
                  download
                  className={secondaryButton}
                >
                  Save as PDF
                </a>
                <button type="button" onClick={() => copyLink("view")} className={secondaryButton}>
                  {copied === "view" ? "View-only link copied" : "Copy view-only link"}
                </button>
                <p className={`${hintClass} mt-0 w-full text-ground/70`}>
                  {staff
                    ? "The view-only link shows the couple’s timeline on our website, without behind-the-scenes rows or anything to change."
                    : "The view-only link shows this timeline on our website with nothing to change, for sharing with family, your wedding party or vendors."}
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* No drop animation: the event re-sorts to its new time, so animating back to the handle would mislead. */}
      <DragOverlay dropAnimation={null}>
        {dragging ? (
          <div className="w-max whitespace-nowrap rounded-full border border-burgundy bg-white px-4 py-2 text-label-medium font-dm-sans text-burgundy shadow-lg">
            {dragging.label}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

type RowEditControls = {
  editing: boolean;
  onStart: () => void;
  onCancel: () => void;
  /** Returns an error message, or null when saved. */
  onSave: (label: string, time: string) => string | null;
  onRemove: () => void;
  onReset: () => void;
};

/** Staff form for renaming and retiming one template row. */
function RowEditForm({ row, controls }: { row: TimelineRow; controls: RowEditControls }) {
  const id = useId();
  const [label, setLabel] = useState(row.label);
  const [time, setTime] = useState(toClock(row.time));
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="mt-3 flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(controls.onSave(label, time));
      }}
    >
      <div>
        <label htmlFor={`${id}-label`} className={labelClass}>
          Label
        </label>
        <input id={`${id}-label`} value={label} maxLength={MAX_ROW_LABEL} onChange={(e) => setLabel(e.target.value)} className={inputClass} />
      </div>
      <div className="sm:max-w-48">
        <label htmlFor={`${id}-time`} className={labelClass}>
          Time
        </label>
        <input id={`${id}-time`} type="time" step={TIME_STEP * 60} value={time} onChange={(e) => setTime(e.target.value)} className={inputClass} />
      </div>
      {error && (
        <p role="alert" className={`${hintClass} mt-0 text-burgundy`}>
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={primaryButton}>
          Save
        </button>
        <button type="button" onClick={controls.onCancel} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function TimelineItem({
  row,
  slotId,
  slotTime,
  showSlot,
  lifted,
  staff,
  editing,
  error,
  onEdit,
  onCancel,
  onRemove,
  onSave,
  onKeyMove,
  rowEdit,
}: {
  row: TimelineRow;
  slotId: string;
  slotTime: number;
  showSlot: boolean;
  lifted: boolean;
  staff: boolean;
  editing: boolean;
  error: string | null;
  onEdit: () => void;
  onCancel: () => void;
  onRemove: () => void;
  onSave: (draft: EventDraft) => void;
  onKeyMove: (direction: -1 | 1) => void;
  rowEdit?: RowEditControls;
}) {
  const custom = row.custom;
  const behindScenes = row.audience === "staff";
  const note = row.kind === "note" && !custom;

  return (
    <>
      <DropSlot id={slotId} time={slotTime} active={showSlot} />
      <li className={`${timelineRowClass(!!custom)} ${behindScenes ? "text-ground/70" : ""} ${lifted ? "opacity-40" : ""}`}>
        <span className="pt-0.5 text-right text-body-extra-small font-dm-sans italic text-ground/60">
          {note ? "" : formatDayOfTime(row.time)}
        </span>
        <div className={timelineBodyClass}>
          <span aria-hidden="true" className={timelineDotClass(row)} />
          <span className={`text-body-small font-seriff ${note ? "italic text-ground/80" : custom ? "text-burgundy" : "text-ground"}`}>
            {row.label}
          </span>
          {behindScenes && staff && (
            <span className="ml-2 inline-block rounded-full bg-light-blue px-2 py-0.5 align-middle text-label-small font-dm-sans uppercase tracking-[0.12em] text-dark-blue">
              Behind the scenes
            </span>
          )}
          {row.edited && staff && (
            <span className="ml-2 inline-block rounded-full bg-butter px-2 py-0.5 align-middle text-label-small font-dm-sans uppercase tracking-[0.12em] text-ground">
              Edited
            </span>
          )}
          {rowEdit && !rowEdit.editing && (
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={rowEdit.onStart} className={smallButton} aria-label={`Edit ${row.label}`}>
                Edit
              </button>
              {row.edited && (
                <button type="button" onClick={rowEdit.onReset} className={smallButton} aria-label={`Reset ${row.label}`}>
                  Reset
                </button>
              )}
              <button type="button" onClick={rowEdit.onRemove} className={smallButton} aria-label={`Remove ${row.label}`}>
                Remove
              </button>
            </div>
          )}
          {rowEdit?.editing && <RowEditForm row={row} controls={rowEdit} />}
          {custom && (
            <>
              <span className="ml-2 inline-block rounded-full bg-pink px-2 py-0.5 align-middle text-label-small font-dm-sans uppercase tracking-[0.12em] text-burgundy">
                Your moment{custom.duration > 0 ? ` · ${custom.duration} min` : ""}
              </span>
              {!editing && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <DragHandle
                    id={custom.id}
                    label={`Drag “${custom.description}” to a new spot`}
                    data={{ label: custom.description }}
                    onKeyMove={onKeyMove}
                  />
                  <button type="button" onClick={onEdit} className={smallButton}>
                    Edit
                  </button>
                  <button type="button" onClick={onRemove} className={smallButton} aria-label={`Remove ${custom.description}`}>
                    Remove
                  </button>
                </div>
              )}
              {!editing && error && (
                <p role="alert" className={`${hintClass} text-burgundy`}>
                  {error}
                </p>
              )}
              {editing && (
                <div className="mt-3">
                  <EventForm
                    initial={{ description: custom.description, time: toClock(custom.time), duration: custom.duration }}
                    submitLabel="Save"
                    error={error}
                    onSubmit={onSave}
                    onCancel={onCancel}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </li>
    </>
  );
}
