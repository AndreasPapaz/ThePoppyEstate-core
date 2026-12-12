import { describe, expect, it } from "vitest";
import { initialTourState, tourReducer, type TourAction, type TourState } from "./tourState";

const run = (...actions: TourAction[]) => actions.reduce<TourState>(tourReducer, initialTourState);

describe("tour state", () => {
  it("starts on the exterior of the 1st floor", () => {
    expect(initialTourState).toEqual({ mode: "exterior", floor: "1f", roomId: null });
  });

  it("walks exterior -> cutaway -> room -> close -> cutaway -> back", () => {
    let s = tourReducer(initialTourState, { type: "enter" });
    expect(s).toEqual({ mode: "cutaway", floor: "1f", roomId: null });
    s = tourReducer(s, { type: "select", roomId: "main-hall" });
    expect(s).toEqual({ mode: "room", floor: "1f", roomId: "main-hall" });
    s = tourReducer(s, { type: "close" });
    expect(s).toEqual({ mode: "cutaway", floor: "1f", roomId: null });
    s = tourReducer(s, { type: "back" });
    expect(s).toEqual({ mode: "exterior", floor: "1f", roomId: null });
  });

  it("switches floors from the cutaway and from an open room", () => {
    expect(run({ type: "enter" }, { type: "switchFloor", floor: "2f" })).toEqual({ mode: "cutaway", floor: "2f", roomId: null });
    expect(run({ type: "enter" }, { type: "select", roomId: "lounge" }, { type: "switchFloor", floor: "2f" })).toEqual({
      mode: "cutaway",
      floor: "2f",
      roomId: null,
    });
  });

  it("follows a selected room to its floor (e.g. from the 2D fallback or room list)", () => {
    expect(run({ type: "select", roomId: "grooms-suite" })).toEqual({ mode: "room", floor: "2f", roomId: "grooms-suite" });
  });

  it("ignores unknown rooms and closing when no room is open", () => {
    expect(run({ type: "select", roomId: "nope" })).toEqual(initialTourState);
    expect(run({ type: "close" })).toEqual(initialTourState);
    expect(run({ type: "enter" }, { type: "close" })).toEqual({ mode: "cutaway", floor: "1f", roomId: null });
  });

  it("keeps the floor when going back outside and in again", () => {
    expect(run({ type: "enter" }, { type: "switchFloor", floor: "2f" }, { type: "back" }, { type: "enter" })).toEqual({
      mode: "cutaway",
      floor: "2f",
      roomId: null,
    });
  });
});
