import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { parseTourBooking, SIGNATURE_TOLERANCE_SECONDS, toVenueLocal, verifyCalendlySignature } from "./calendly";

const KEY = "test-signing-key";
const NOW = 1_800_000_000;
const sign = (body: string, t = NOW, key = KEY) =>
  `t=${t},v1=${createHmac("sha256", key).update(`${t}.${body}`).digest("hex")}`;

describe("verifyCalendlySignature", () => {
  const body = '{"event":"invitee.created"}';

  it("accepts a correctly signed, fresh body", () => {
    expect(verifyCalendlySignature(sign(body), body, KEY, NOW)).toBe(true);
  });

  it("rejects a tampered body, wrong key, or missing header", () => {
    expect(verifyCalendlySignature(sign(body), body + " ", KEY, NOW)).toBe(false);
    expect(verifyCalendlySignature(sign(body, NOW, "other"), body, KEY, NOW)).toBe(false);
    expect(verifyCalendlySignature(null, body, KEY, NOW)).toBe(false);
    expect(verifyCalendlySignature(sign(body), body, "", NOW)).toBe(false);
  });

  it("rejects stale timestamps and malformed headers", () => {
    const old = NOW - SIGNATURE_TOLERANCE_SECONDS - 1;
    expect(verifyCalendlySignature(sign(body, old), body, KEY, NOW)).toBe(false);
    expect(verifyCalendlySignature("t=abc,v1=zz", body, KEY, NOW)).toBe(false);
    expect(verifyCalendlySignature(`t=${NOW}`, body, KEY, NOW)).toBe(false);
    expect(verifyCalendlySignature(`t=${NOW},v1=abcd`, body, KEY, NOW)).toBe(false);
  });
});

describe("toVenueLocal", () => {
  it("converts UTC to Aurora time, across standard and daylight time", () => {
    expect(toVenueLocal("2029-12-12T18:00:00.000000Z")).toEqual({ date: "2029-12-12", time: "12:00" });
    expect(toVenueLocal("2027-07-04T15:30:00Z")).toEqual({ date: "2027-07-04", time: "10:30" });
  });

  it("rolls the date back when UTC is already the next day", () => {
    expect(toVenueLocal("2027-03-15T01:00:00Z")).toEqual({ date: "2027-03-14", time: "20:00" });
  });
});

const webhook = (overrides: Record<string, unknown> = {}) => ({
  event: "invitee.created",
  created_at: "2029-11-01T10:00:00.000000Z",
  payload: {
    uri: "https://api.calendly.com/scheduled_events/EV1/invitees/INV1",
    email: "sam@example.com",
    name: " Sam & Alex ",
    old_invitee: null,
    scheduled_event: {
      start_time: "2029-12-12T18:00:00.000000Z",
      event_type: "https://api.calendly.com/event_types/TOUR",
    },
    ...overrides,
  },
});

describe("parseTourBooking", () => {
  it("reads a new booking in venue time", () => {
    expect(parseTourBooking(webhook())).toEqual({
      inviteeUri: "https://api.calendly.com/scheduled_events/EV1/invitees/INV1",
      email: "sam@example.com",
      name: "Sam & Alex",
      eventTypeUri: "https://api.calendly.com/event_types/TOUR",
      rescheduled: false,
      phone: "",
      date: "2029-12-12",
      time: "12:00",
    });
  });

  it("flags reschedules", () => {
    const b = parseTourBooking(webhook({ old_invitee: "https://api.calendly.com/scheduled_events/EV0/invitees/INV0" }));
    expect(b?.rescheduled).toBe(true);
  });

  it("reads the phone from a phone question, else the text-reminder number", () => {
    const qa = [
      { question: "Wedding date?", answer: "June 2028", position: 0 },
      { question: "Phone Number", answer: " +1 630-555-0100 ", position: 1 },
    ];
    expect(parseTourBooking(webhook({ questions_and_answers: qa, text_reminder_number: "+1 312-555-0199" }))?.phone).toBe(
      "+1 630-555-0100",
    );
    expect(parseTourBooking(webhook({ text_reminder_number: "+1 312-555-0199" }))?.phone).toBe("+1 312-555-0199");
    expect(parseTourBooking(webhook({ questions_and_answers: [], text_reminder_number: null }))?.phone).toBe("");
  });

  it("ignores other events and malformed bodies", () => {
    expect(parseTourBooking({ ...webhook(), event: "invitee.canceled" })).toBeNull();
    expect(parseTourBooking(webhook({ email: "not-an-email" }))).toBeNull();
    expect(parseTourBooking(null)).toBeNull();
  });
});
