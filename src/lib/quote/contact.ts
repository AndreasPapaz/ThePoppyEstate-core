/** Browser-safe helpers for a hand-off's contact details. */
import type { HandoffDetails } from "./handoff";

/** "Sam Rivera", "Sam", or the email when no name was given. */
export function contactName(details: Pick<HandoffDetails, "firstName" | "lastName" | "email">): string {
  return [details.firstName, details.lastName].filter(Boolean).join(" ") || details.email;
}
