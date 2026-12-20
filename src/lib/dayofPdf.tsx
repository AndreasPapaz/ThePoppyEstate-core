/**
 * The day-of timeline as a PDF, styled like the /dayof-itinerary page: the
 * site's cream page, centered logo, a small uppercase eyebrow, burgundy serif
 * headings, a time column with italic times, the couple's moments on a pink
 * band and behind-the-scenes rows tagged in blue. Server only: rendered by the
 * /dayof-itinerary/pdf and /admin/dayof-itinerary/pdf routes.
 *
 * Fonts: DM Sans (the site's sans, bundled with the quote PDFs) for labels and
 * the built-in Times family standing in for the site's Serriff. Serriff ships
 * only as web fonts (woff2), which react-pdf can't embed, and its web license
 * may not cover PDFs. To use it, add licensed TTF/OTF files to
 * src/lib/quote/assets and swap SERIF below.
 */
import path from "node:path";
import { Document, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import {
  coupleChoices,
  formatLength,
  buildTimeline,
  formatDayOfTime,
  formatDuration,
  parseDayOfParams,
  rehearsalDate,
  type DayOfChoices,
  type DayOfMode,
  type TimelineRow,
} from "@/lib/dayof";
import type { RawSearchParams } from "@/lib/itinerary";
import { ASSETS } from "@/lib/quote/QuotePdf"; // also registers the "DM Sans" font family

/** The site's palette (globals.css), with translucent tints pre-blended onto the cream page. */
const c = {
  page: "#f5f3ef",
  burgundy: "#571c2b",
  green: "#435245",
  ground: "#5d524b",
  groundSoft: "#8f8681", // ground at ~70%
  groundFaint: "#aaa29c", // ground at ~60%
  rule: "#e0d3d0", // burgundy at 15%
  pink: "#fdd9cf",
  pinkBand: "#f7e9e2", // pink at 25%
  butterBand: "#f5ecc8", // butter at 50%
  butter: "#f5e5a2",
  gold: "#ecc63f",
  lightBlue: "#e3e4ea",
  darkBlue: "#27397a",
};

const SERIF = "Times-Roman";
const SERIF_ITALIC = "Times-Italic";
const SANS = "DM Sans";

// Line guide geometry (points): the time column, then a gutter with the line down its middle.
const TIME_W = 60;
const GUIDE_W = 22;
const LINE_X = TIME_W + GUIDE_W / 2;
const ROW_PAD = 2.4;
const CUSTOM_PAD = 4;
/** From a row's top padding to the middle of its first line of 10.5pt text. */
const TEXT_MID = 6.6;

const s = StyleSheet.create({
  page: { backgroundColor: c.page, paddingTop: 28, paddingBottom: 48, paddingHorizontal: 54, fontFamily: SANS, fontSize: 9, color: c.ground },
  logo: { width: 44, alignSelf: "center", marginBottom: 12 },
  eyebrow: { fontSize: 7, letterSpacing: 2.4, color: c.green, textTransform: "uppercase" },
  hero: { flexDirection: "row", alignItems: "flex-end", paddingBottom: 14, borderBottomWidth: 0.75, borderBottomColor: c.rule, marginBottom: 14 },
  heroLeft: { width: "56%", paddingRight: 18 },
  heading: { fontFamily: SERIF, fontSize: 30, lineHeight: 1.02, color: c.burgundy, marginTop: 8 },
  heroRight: { width: "44%" },
  pinkRule: { width: 54, height: 1.2, backgroundColor: c.pink, marginBottom: 10 },
  heroMeta: { fontFamily: SERIF, fontSize: 10.5, lineHeight: 1.45, color: c.ground },
  dayHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 8 },
  dayTitle: { fontFamily: SERIF, fontSize: 19, color: c.burgundy },
  dayDate: { fontFamily: SERIF_ITALIC, fontSize: 9, color: c.groundSoft, marginTop: 2 },
  dancing: { fontSize: 8.5, color: c.green, textAlign: "right" },
  estimate: { fontSize: 7.5, color: c.groundSoft, textAlign: "right", marginTop: 2 },
  rehearsal: { paddingBottom: 12, marginBottom: 12, borderBottomWidth: 0.75, borderBottomColor: c.rule },
  rehearsalText: { fontFamily: SERIF, fontSize: 10.5, color: c.ground, marginTop: 6 },
  warning: { borderLeftWidth: 3, borderLeftColor: c.gold, backgroundColor: c.butterBand, paddingVertical: 7, paddingHorizontal: 10, fontSize: 8, lineHeight: 1.4, marginBottom: 10 },
  list: { borderTopWidth: 0.75, borderTopColor: c.rule, paddingTop: 6 },
  // Rows sit flush (no margins) so the line guide runs unbroken from row to row.
  row: { flexDirection: "row", paddingVertical: ROW_PAD },
  customRow: { flexDirection: "row", paddingVertical: CUSTOM_PAD, backgroundColor: c.pinkBand },
  customEdge: { position: "absolute", left: 0, top: 0, bottom: 0, width: 3, backgroundColor: c.pink },
  time: { width: TIME_W, textAlign: "right", fontFamily: SERIF_ITALIC, fontSize: 8.5, color: c.groundFaint, paddingTop: 1.5 },
  guide: { width: GUIDE_W },
  line: { position: "absolute", left: LINE_X, width: 0.75, backgroundColor: c.rule },
  body: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center" },
  label: { fontFamily: SERIF, fontSize: 10.5, lineHeight: 1.25, color: c.ground },
  note: { fontFamily: SERIF_ITALIC, fontSize: 10, lineHeight: 1.25, color: c.groundSoft },
  staffLabel: { fontFamily: SERIF, fontSize: 10.5, lineHeight: 1.25, color: c.groundSoft },
  customLabel: { fontFamily: SERIF, fontSize: 10.5, lineHeight: 1.25, color: c.burgundy },
  tags: { flexDirection: "row", marginLeft: 6 },
  pinkTag: { fontSize: 6, letterSpacing: 1, textTransform: "uppercase", color: c.burgundy, backgroundColor: c.pink, borderRadius: 6, paddingVertical: 1.5, paddingHorizontal: 5 },
  blueTag: { fontSize: 6, letterSpacing: 1, textTransform: "uppercase", color: c.darkBlue, backgroundColor: c.lightBlue, borderRadius: 6, paddingVertical: 1.5, paddingHorizontal: 5 },
  // Highlighted like a marker: butter band with a gold edge.
  rowNote: { fontSize: 7.5, color: c.ground, marginTop: 2, lineHeight: 1.3, backgroundColor: c.butter, borderLeftWidth: 1.5, borderLeftColor: c.gold, paddingVertical: 1.5, paddingHorizontal: 5 },
  notesBlock: { marginTop: 12, paddingTop: 8, borderTopWidth: 0.75, borderTopColor: c.rule },
  notesText: { fontFamily: SERIF, fontSize: 10, lineHeight: 1.4, color: c.ground, marginTop: 4 },
  disclaimer: { marginTop: 12, fontSize: 7.5, color: c.groundSoft, lineHeight: 1.4 },
  footer: { position: "absolute", bottom: 24, left: 54, right: 54, flexDirection: "row", justifyContent: "space-between", fontSize: 6.5, letterSpacing: 1.6, color: c.green, textTransform: "uppercase" },
});

export type DayOfPdfProps = { choices: DayOfChoices; mode: DayOfMode };

/** The dot on the line guide: filled for moments, hollow for notes, burgundy with a pink ring for the couple's own, blue for behind the scenes. */
function dotStyle(row: TimelineRow, staff: boolean, mid: number) {
  const own = row.custom?.source === "couple";
  const size = own ? 6 : row.kind === "note" && !row.custom ? 4 : 4.5;
  const base = { position: "absolute" as const, left: LINE_X - size / 2, top: mid - size / 2, width: size, height: size, borderRadius: size / 2 };
  if (own) return { ...base, backgroundColor: c.burgundy, borderWidth: 1.5, borderColor: c.pink };
  if (row.kind === "note" && !row.custom) return { ...base, backgroundColor: c.page, borderWidth: 0.75, borderColor: c.groundFaint };
  if (staff && row.audience === "staff") return { ...base, backgroundColor: c.darkBlue, opacity: 0.5 };
  return { ...base, backgroundColor: c.burgundy, opacity: 0.6 };
}

function PdfRow({ row, staff, first, last }: { row: TimelineRow; staff: boolean; first: boolean; last: boolean }) {
  const note = row.kind === "note" && !row.custom;
  const behindScenes = staff && row.audience === "staff";
  const own = row.custom?.source === "couple";
  const style = own ? s.customLabel : note ? s.note : behindScenes ? s.staffLabel : s.label;
  const mid = (own ? CUSTOM_PAD : ROW_PAD) + TEXT_MID;
  // The line runs the row's full height, trimmed to start at the first dot and stop at the last.
  const line = { ...s.line, top: first ? mid : 0, ...(last ? { height: first ? 0 : mid } : { bottom: 0 }) };
  return (
    <View style={own ? s.customRow : s.row} wrap={false}>
      {own && <View style={s.customEdge} />}
      <View style={line} />
      <View style={dotStyle(row, staff, mid)} />
      <Text style={s.time}>{note ? "" : formatDayOfTime(row.time)}</Text>
      <View style={s.guide} />
      <View style={s.body}>
        <Text style={style}>{row.label}</Text>
        {(own || behindScenes) && (
          <View style={s.tags}>
            {own && row.custom && <Text style={s.pinkTag}>Your moment{row.custom.duration > 0 ? ` · ${row.custom.duration} min` : ""}</Text>}
            {behindScenes && <Text style={s.blueTag}>Behind the scenes</Text>}
          </View>
        )}
        {/* Staff notes are only set in staff mode (buildTimeline). Full width, so they wrap under the label. */}
        {row.note && (
          <View style={{ width: "100%", flexDirection: "row" }}>
            <Text style={s.rowNote}>Note: {row.note}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

export function DayOfPdf({ choices: given, mode }: DayOfPdfProps) {
  // A couple PDF never shows staff-only content, whatever it was given.
  const choices = mode === "couple" ? coupleChoices(given) : given;
  const t = buildTimeline(choices, mode);
  const staff = mode === "staff";
  const rehearsal = choices.rehearsal ? (choices.date ? rehearsalDate(choices.date) : null) : null;
  const heading = choices.names ?? "Your Wedding Day";

  return (
    <Document title={`Day of Schedule${choices.names ? ` · ${choices.names}` : ""}`} author="The Poppy Estate">
      <Page size="LETTER" style={s.page}>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
        <Image src={path.join(ASSETS, "logo.png")} style={s.logo} />

        <View style={s.hero}>
          <View style={s.heroLeft}>
            <Text style={s.eyebrow}>{staff ? "Day of schedule · Staff copy" : "The Poppy Estate · Day of schedule"}</Text>
            <Text style={s.heading}>{heading}</Text>
          </View>
          <View style={s.heroRight}>
            <View style={s.pinkRule} />
            <Text style={s.heroMeta}>
              {[choices.eventType === "ceremony" ? "Onsite ceremony + reception" : "Reception", choices.service === "plated" ? "plated dinner" : "buffet dinner"].join(", ")}
              {"\n"}
              {formatDayOfTime(t.start)} to {formatDayOfTime(t.end)}
            </Text>
          </View>
        </View>

        {choices.rehearsal && (
          <View style={s.rehearsal} wrap={false}>
            <Text style={s.dayTitle}>Rehearsal day</Text>
            {(rehearsal || choices.rehearsalTime !== null) && (
              <Text style={s.dayDate}>
                {[rehearsal?.label, choices.rehearsalTime !== null ? formatDayOfTime(choices.rehearsalTime) : null].filter(Boolean).join(" · ")}
              </Text>
            )}
            <Text style={s.rehearsalText}>
              {choices.rehearsalTime !== null
                ? "Your rehearsal is onsite at The Poppy Estate."
                : "Your rehearsal is onsite at The Poppy Estate. We'll confirm the time with you."}
            </Text>
            {choices.rehearsalNotes && <Text style={s.rehearsalText}>{choices.rehearsalNotes}</Text>}
          </View>
        )}

        <View style={s.dayHeader}>
          <View>
            <Text style={s.dayTitle}>Wedding day</Text>
            {choices.date && <Text style={s.dayDate}>{choices.date.label}</Text>}
          </View>
          <View>
            <Text style={s.dancing}>{formatDuration(t.dancingMinutes)} of open dancing</Text>
            <Text style={s.estimate}>Estimated {formatLength(t.length)} event</Text>
          </View>
        </View>

        {t.shortDancing && (
          <Text style={s.warning}>
            That leaves only {formatDuration(t.dancingMinutes)} of dancing. Talk to us about extending your event if you&apos;d like more time on the dance
            floor.
          </Text>
        )}

        <View style={s.list}>
          {t.rows.map((row, i) => (
            <PdfRow key={row.key} row={row} staff={staff} first={i === 0} last={i === t.rows.length - 1} />
          ))}
        </View>

        {choices.notes && (
          <View style={s.notesBlock} wrap={false}>
            <Text style={s.eyebrow}>Notes</Text>
            <Text style={s.notesText}>{choices.notes}</Text>
          </View>
        )}
        {staff && choices.staffNotes && (
          <View style={s.notesBlock} wrap={false}>
            <Text style={s.eyebrow}>Staff notes · behind the scenes</Text>
            <Text style={s.notesText}>{choices.staffNotes}</Text>
          </View>
        )}

        {!staff && (
          <Text style={s.disclaimer}>This is a sample timeline to help you picture your day. Our team will finalize your day-of schedule with you.</Text>
        )}

        <View style={s.footer} fixed>
          <Text>The Poppy Estate · Aurora, Illinois</Text>
          <Text render={({ pageNumber, totalPages }) => (totalPages > 1 ? `Page ${pageNumber} of ${totalPages}` : "thepoppyestate.com")} />
        </View>
      </Page>
    </Document>
  );
}

export function renderDayOfPdf(props: DayOfPdfProps): Promise<Buffer> {
  return renderToBuffer(<DayOfPdf {...props} />);
}

/** Build the PDF download response for a request's link values. Bad values fall back like the page. */
export async function dayOfPdfResponse(searchParams: URLSearchParams, mode: DayOfMode): Promise<Response> {
  const raw: RawSearchParams = {};
  for (const key of new Set(searchParams.keys())) {
    const values = searchParams.getAll(key);
    raw[key] = values.length > 1 ? values : values[0];
  }
  const choices = parseDayOfParams(raw, mode);
  const pdf = await renderDayOfPdf({ choices, mode });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${dayOfPdfFilename(choices)}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

/** "Day-of-Timeline-2028-10-07.pdf", or with no date "Day-of-Timeline.pdf". */
export function dayOfPdfFilename(choices: DayOfChoices): string {
  return `Day-of-Timeline${choices.date ? `-${choices.date.iso}` : ""}.pdf`;
}
