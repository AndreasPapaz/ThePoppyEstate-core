import { headers } from "next/headers";
import type { RequestContext } from "./bot-protection";

export async function getRequestContext(): Promise<RequestContext> {
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    headerStore.get("x-real-ip") ||
    headerStore.get("x-vercel-forwarded-for") ||
    "unknown";
  const userAgent = headerStore.get("user-agent") || "unknown";
  return { ip, userAgent };
}
