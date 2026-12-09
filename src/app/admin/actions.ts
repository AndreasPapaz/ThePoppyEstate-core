"use server";

import { redirect } from "next/navigation";
import { checkPassword, readAdminConfig } from "@/lib/admin-auth";
import { endAdminSession, startAdminSession } from "./session";

export type LoginState = { error: string | null };

/** Slows down password guessing. */
const FAILED_LOGIN_DELAY_MS = 1000;

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const config = readAdminConfig();
  if (!config) {
    return { error: "Admin login isn't set up yet. Add TOUR_ADMIN_PASSWORD and TOUR_ADMIN_SESSION_SECRET to the environment." };
  }
  const password = String(formData.get("password") ?? "");
  if (!checkPassword(password, config)) {
    await new Promise((r) => setTimeout(r, FAILED_LOGIN_DELAY_MS));
    return { error: "That password isn't right." };
  }
  await startAdminSession();
  redirect("/admin/tour-day");
}

export async function logout(): Promise<void> {
  await endAdminSession();
  redirect("/admin/login");
}
