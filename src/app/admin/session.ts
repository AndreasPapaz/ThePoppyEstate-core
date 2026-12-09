import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_SESSION_COOKIE,
  createSessionToken,
  readAdminConfig,
  verifySessionToken,
} from "@/lib/admin-auth";

export async function isAdmin(): Promise<boolean> {
  // Read cookies first, unconditionally: this marks admin pages as per-request,
  // so a build without env vars can't prerender a permanent redirect.
  const cookieStore = await cookies();
  const config = readAdminConfig();
  if (!config) return false;
  return verifySessionToken(cookieStore.get(ADMIN_SESSION_COOKIE)?.value, config);
}

/** Call at the top of every admin page and admin Server Function. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}

export async function startAdminSession(): Promise<void> {
  const config = readAdminConfig();
  if (!config) throw new Error("Admin auth is not configured.");
  const { token, expiresAt } = createSessionToken(config);
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/admin",
    expires: new Date(expiresAt),
  });
}

export async function endAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete({ name: ADMIN_SESSION_COOKIE, path: "/admin" });
}
