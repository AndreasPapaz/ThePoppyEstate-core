import type { NextRequest } from "next/server";
import { dayOfPdfResponse } from "@/lib/dayofPdf";
import { requireAdmin } from "../../session";

/** The staff timeline (with behind-the-scenes rows) as a PDF download. Staff only. */
export async function GET(request: NextRequest) {
  await requireAdmin();
  return dayOfPdfResponse(request.nextUrl.searchParams, "staff");
}
