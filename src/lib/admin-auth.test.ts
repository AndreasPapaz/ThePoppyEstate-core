import { describe, expect, it } from "vitest";
import {
  ADMIN_SESSION_TTL_MS,
  checkPassword,
  createSessionToken,
  readAdminConfig,
  verifySessionToken,
} from "./admin-auth";

const config = { password: "correct horse battery", secret: "s".repeat(40) };
const NOW = 1_800_000_000_000;

describe("readAdminConfig", () => {
  it("needs a password and a long enough secret", () => {
    expect(readAdminConfig({})).toBeNull();
    expect(readAdminConfig({ TOUR_ADMIN_PASSWORD: "pw" })).toBeNull();
    expect(readAdminConfig({ TOUR_ADMIN_PASSWORD: "pw", TOUR_ADMIN_SESSION_SECRET: "short" })).toBeNull();
    expect(readAdminConfig({ TOUR_ADMIN_PASSWORD: "pw", TOUR_ADMIN_SESSION_SECRET: "x".repeat(32) })).toEqual({ password: "pw", secret: "x".repeat(32) });
  });
});

describe("checkPassword", () => {
  it("accepts only the exact password", () => {
    expect(checkPassword("correct horse battery", config)).toBe(true);
    expect(checkPassword("correct horse batter", config)).toBe(false);
    expect(checkPassword("", config)).toBe(false);
    expect(checkPassword("Correct horse battery", config)).toBe(false);
  });
});

describe("session tokens", () => {
  it("round-trips before expiry", () => {
    const { token, expiresAt } = createSessionToken(config, NOW);
    expect(expiresAt).toBe(NOW + ADMIN_SESSION_TTL_MS);
    expect(verifySessionToken(token, config, NOW + 1000)).toBe(true);
  });

  it("rejects expired tokens", () => {
    const { token } = createSessionToken(config, NOW);
    expect(verifySessionToken(token, config, NOW + ADMIN_SESSION_TTL_MS + 1)).toBe(false);
  });

  it("rejects tampered or malformed tokens", () => {
    const { token } = createSessionToken(config, NOW);
    const [payload, sig] = token.split(".");
    expect(verifySessionToken(`${Number(payload) + 999999}.${sig}`, config, NOW)).toBe(false);
    expect(verifySessionToken(`${payload}.${sig.slice(0, -1)}A`, config, NOW)).toBe(sig.endsWith("A"));
    for (const bad of [undefined, "", "abc", `${payload}`, `${payload}.`, `${payload}.${sig}.x`]) {
      expect(verifySessionToken(bad, config, NOW)).toBe(false);
    }
  });

  it("is invalidated by changing the secret or the password", () => {
    const { token } = createSessionToken(config, NOW);
    expect(verifySessionToken(token, { ...config, secret: "t".repeat(40) }, NOW)).toBe(false);
    expect(verifySessionToken(token, { ...config, password: "new password" }, NOW)).toBe(false);
  });
});
