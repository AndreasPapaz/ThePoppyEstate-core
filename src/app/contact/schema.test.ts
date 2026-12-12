import { describe, expect, it } from "vitest";
import { inquirySchema } from "./schema";

const valid = {
  firstName: "Sam",
  lastName: "Rivera",
  email: "sam@example.com",
  phone: "(630) 555-0100",
  eventType: "Wedding",
  eventName: "Sam & Alex Wedding",
  eventDate: "2099-06-12",
  guestCount: "150",
  message: "We'd love to tour!",
  hearAboutUs: "Instagram",
};

describe("inquirySchema fianceName", () => {
  it("is optional", () => {
    const r = inquirySchema.safeParse(valid);
    expect(r.success).toBe(true);
    expect(r.data?.fianceName).toBeUndefined();
  });

  it("treats blank as not given", () => {
    expect(inquirySchema.parse({ ...valid, fianceName: "   " }).fianceName).toBeUndefined();
  });

  it.each(["Alex", "José María", "Zoë"])("accepts %s", (name) => {
    expect(inquirySchema.parse({ ...valid, fianceName: `  ${name} ` }).fianceName).toBe(name);
  });

  it.each(["http://spam.example", "Alex 2", "<b>Alex</b>", "x".repeat(51)])("rejects %j", (name) => {
    const r = inquirySchema.safeParse({ ...valid, fianceName: name });
    expect(r.success).toBe(false);
    expect(r.error?.flatten().fieldErrors.fianceName?.[0]).toMatch(/Fiancé name/);
  });
});

describe("inquirySchema firstName", () => {
  it("uses the 'Your name' label in errors", () => {
    const r = inquirySchema.safeParse({ ...valid, firstName: "" });
    expect(r.error?.flatten().fieldErrors.firstName?.[0]).toBe("Your name is required.");
  });
});

describe("inquirySchema hearAboutUs", () => {
  it("accepts TikTok", () => {
    expect(inquirySchema.parse({ ...valid, hearAboutUs: "TikTok" }).hearAboutUs).toBe("TikTok");
  });

  it("rejects options not in the list", () => {
    expect(inquirySchema.safeParse({ ...valid, hearAboutUs: "Tiktok" }).success).toBe(false);
  });
});

describe("inquirySchema fianceLastName", () => {
  it("is optional and independent of the first name", () => {
    expect(inquirySchema.parse(valid).fianceLastName).toBeUndefined();
    expect(inquirySchema.parse({ ...valid, fianceLastName: " O'Brien-Smith " }).fianceLastName).toBe("O'Brien-Smith");
  });

  it.each(["Chen2", "<i>x</i>", "x".repeat(51)])("rejects %j", (name) => {
    const r = inquirySchema.safeParse({ ...valid, fianceLastName: name });
    expect(r.error?.flatten().fieldErrors.fianceLastName?.[0]).toMatch(/Fiancé last name/);
  });
});

describe("inquirySchema eventType", () => {
  it("is required", () => {
    const r = inquirySchema.safeParse({ ...valid, eventType: undefined });
    expect(r.success).toBe(false);
    expect(r.error?.flatten().fieldErrors.eventType?.[0]).toBe("Please select the type of event.");
  });

  it.each(["Wedding", "Shower", "Corporate", "Celebration", "Other"])("accepts %s", (eventType) => {
    expect(inquirySchema.parse({ ...valid, eventType }).eventType).toBe(eventType);
  });

  it.each(["Gala", "", "wedding"])("rejects %j", (eventType) => {
    const r = inquirySchema.safeParse({ ...valid, eventType });
    expect(r.success).toBe(false);
    expect(r.error?.flatten().fieldErrors.eventType?.[0]).toBe("Please select the type of event.");
  });
});

describe("inquirySchema eventName", () => {
  it("is optional", () => {
    expect(inquirySchema.parse({ ...valid, eventName: "" }).eventName).toBeUndefined();
    expect(inquirySchema.parse({ ...valid, eventName: undefined }).eventName).toBeUndefined();
  });

  it("still rejects links", () => {
    expect(inquirySchema.safeParse({ ...valid, eventName: "www.spam.com" }).success).toBe(false);
  });
});

describe("inquirySchema hearAboutUs YouTube", () => {
  it("accepts YouTube", () => {
    expect(inquirySchema.parse({ ...valid, hearAboutUs: "YouTube" }).hearAboutUs).toBe("YouTube");
  });
});
