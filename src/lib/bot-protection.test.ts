import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HONEYPOT_FIELD, readHoneypotValue } from "./bot-protection";

// Words browser autofill and password managers use to decide what to fill in.
const AUTOFILL_HINTS = /company|organi[sz]ation|business|url|website|web|site|name|email|mail|phone|tel|address|street|city|state|zip|postal|country|card|user/i;

describe("honeypot field", () => {
  it("has a name autofill won't fill (a visitor's saved company name once tripped it)", () => {
    expect(HONEYPOT_FIELD).not.toMatch(AUTOFILL_HINTS);
  });

  it("has a label autofill won't fill", () => {
    const source = readFileSync(path.join(__dirname, "../components/FormBotFields.tsx"), "utf8");
    const label = source.match(/<label htmlFor=\{HONEYPOT_FIELD\}>([^<]*)<\/label>/)?.[1];
    expect(label).toBeTruthy();
    expect(label).not.toMatch(AUTOFILL_HINTS);
  });

  it("reads the field, ignoring whitespace", () => {
    const formData = new FormData();
    expect(readHoneypotValue(formData)).toBe("");
    formData.set(HONEYPOT_FIELD, "  spam  ");
    expect(readHoneypotValue(formData)).toBe("spam");
  });
});
