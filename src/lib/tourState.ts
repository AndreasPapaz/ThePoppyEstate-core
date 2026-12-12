import { roomById, type FloorId } from "@/content/tourSpace";

/**
 * What the 3D tour is showing. DOM controls and the 3D canvas both drive it:
 *
 *   exterior --enter--> cutaway(floor) --select--> room(roomId)
 *      ^                   |  ^ \__switchFloor__/        |
 *      |_______back________|  |__________close___________|
 */
export type TourMode = "exterior" | "cutaway" | "room";
export type TourState = { mode: TourMode; floor: FloorId; roomId: string | null };

export type TourAction =
  | { type: "enter" }
  | { type: "back" }
  | { type: "switchFloor"; floor: FloorId }
  | { type: "select"; roomId: string }
  | { type: "close" };

export const initialTourState: TourState = { mode: "exterior", floor: "1f", roomId: null };

export function tourReducer(state: TourState, action: TourAction): TourState {
  switch (action.type) {
    case "enter":
      return { ...state, mode: "cutaway", roomId: null };
    case "back":
      return { ...state, mode: "exterior", roomId: null };
    case "switchFloor":
      return { mode: "cutaway", floor: action.floor, roomId: null };
    case "select": {
      const room = roomById(action.roomId);
      if (!room) return state;
      return { mode: "room", floor: room.floor, roomId: room.id };
    }
    case "close":
      return state.mode === "room" ? { ...state, mode: "cutaway", roomId: null } : state;
  }
}
