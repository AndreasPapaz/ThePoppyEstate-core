import type { NextRequest } from "next/server";
import { dayOfPdfResponse } from "@/lib/dayofPdf";

/** The couple's timeline as a PDF download, built from the same link values as the page. */
export async function GET(request: NextRequest) {
  return dayOfPdfResponse(request.nextUrl.searchParams, "couple");
}
