/**
 * The MF+Co. catering quote PDF, styled after Moveable Feast + Co.'s own site
 * (moveablefeastandco.com): a white page, wide-tracked uppercase sans in their
 * khaki gold, a Bodoni-style serif with italic accents, and thin gold rules.
 * Their web fonts (Nexa, Bodoni) are licensed, so this uses DM Sans and the
 * built-in Times as stand-ins. Server only: rendered by createMfcoQuotePdf.
 */
import path from "node:path";
import { Fragment } from "react";
import { Document, Font, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import { mfcoIncluded, salads, sides } from "@/content/mfco";
import { formatLongDate, type IsoDate } from "@/lib/quote/dates";
import { ASSETS } from "@/lib/quote/QuotePdf";
import { formatCents, MFCO_TAX_PERCENT, mfcoLineDetail, mfcoPdfSectionOrder, mfcoServiceLabel, type MfcoLine, type MfcoQuote, type MfcoSection, type MfcoSelections } from "./pricing";

Font.register({
  family: "MF Sans",
  fonts: [
    { src: path.join(ASSETS, "dm-sans-regular.ttf"), fontWeight: 400 },
    { src: path.join(ASSETS, "dm-sans-bold.ttf"), fontWeight: 700 },
  ],
});

export type MfcoPdfData = {
  quote: MfcoQuote;
  selections: MfcoSelections;
  guests: number;
  eventDate?: IsoDate;
  preparedFor?: string;
  issuedOn: IsoDate;
};

const mf = {
  gold: "#a49970",
  ink: "#1f1f1f",
  text: "#4f4f4f",
  muted: "#8c8c8c",
  rule: "#c9c1a3",
};

const s = StyleSheet.create({
  page: { backgroundColor: "#ffffff", paddingTop: 24, paddingBottom: 22, paddingHorizontal: 54, fontFamily: "MF Sans", fontSize: 9, color: mf.text },
  logo: { width: 64, height: 64, alignSelf: "center" },
  tagline: { textAlign: "center", fontSize: 7.5, letterSpacing: 3, color: mf.gold, marginTop: 8 },
  rule: { borderBottomWidth: 0.75, borderBottomColor: mf.rule },
  title: { textAlign: "center", fontFamily: "Times-Roman", fontSize: 25, color: mf.ink, marginTop: 6 },
  titleItalic: { fontFamily: "Times-Italic" },
  subtitle: { textAlign: "center", fontSize: 8.5, letterSpacing: 2.6, color: mf.gold, marginTop: 5, marginBottom: 11 },
  meta: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8 },
  metaLabel: { fontSize: 7, letterSpacing: 2.2, color: mf.gold, marginBottom: 3 },
  metaValue: { fontFamily: "Times-Roman", fontSize: 12, color: mf.ink },
  included: { fontFamily: "Times-Italic", fontSize: 9.5, lineHeight: 1.45, color: mf.text, textAlign: "center", paddingVertical: 8, paddingHorizontal: 18 },
  section: { paddingTop: 8, paddingBottom: 1 },
  sectionTitle: { fontSize: 8.5, letterSpacing: 2.6, color: mf.gold, marginBottom: 6 },
  item: { flexDirection: "row", alignItems: "flex-start", marginBottom: 4 },
  itemName: { flex: 1, paddingRight: 16, fontFamily: "Times-Roman", fontSize: 11, lineHeight: 1.25, color: mf.ink },
  itemDetail: { width: 118, fontSize: 7.5, letterSpacing: 0.8, color: mf.muted, textAlign: "right", paddingTop: 2.5 },
  itemAmount: { width: 72, fontSize: 9.5, color: mf.ink, letterSpacing: 0.4, textAlign: "right", paddingTop: 1.5 },
  menuRow: { flexDirection: "row", marginBottom: 4 },
  menuLabel: { width: 62, fontSize: 7.5, letterSpacing: 2, color: mf.gold, paddingTop: 2.5 },
  menuValue: { flex: 1, fontFamily: "Times-Roman", fontSize: 11, lineHeight: 1.3, color: mf.ink },
  subtotals: { marginTop: 8, paddingTop: 10, borderTopWidth: 0.75, borderTopColor: mf.rule },
  subtotalRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  subtotalLabel: { fontSize: 8, letterSpacing: 2.2, color: mf.muted },
  subtotalAmount: { width: 90, fontSize: 9.5, color: mf.ink, letterSpacing: 0.4, textAlign: "right" },
  totals: { marginTop: 4, paddingTop: 12, borderTopWidth: 0.75, borderTopColor: mf.rule, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  totalLabel: { fontSize: 9, letterSpacing: 3, color: mf.gold },
  totalAmount: { fontFamily: "Times-Roman", fontSize: 24, color: mf.ink, textAlign: "right" },
  perGuest: { fontSize: 7.5, letterSpacing: 1.5, color: mf.muted, textAlign: "right", marginTop: 3 },
  footer: { marginTop: 10, paddingTop: 8, borderTopWidth: 0.75, borderTopColor: mf.rule, textAlign: "center", fontSize: 7, letterSpacing: 1, lineHeight: 1.6, color: mf.muted },
  footerMark: { fontSize: 7.5, letterSpacing: 3, color: mf.gold },
});

const sectionTitles: Record<MfcoSection, string> = {
  dinner: "DINNER",
  appetizers: "PASSED APPETIZERS",
  stations: "STATIONARY APPETIZERS",
  desserts: "DESSERTS",
};

/** "MOVEABLE FEAST + CO. · JUNE 12, 2027 · 151 GUESTS". */
export function mfcoHeading(guests: number, eventDate?: IsoDate): string {
  return ["MOVEABLE FEAST + CO.", eventDate ? formatLongDate(eventDate).toUpperCase() : null, `${guests} GUESTS`].filter(Boolean).join("  ·  ");
}

/** Dish names can be long, so the name wraps on the left; the "× guests" detail and amount keep their own columns. */
const lineFor = (line: MfcoLine) => (
  <View key={line.id} style={s.item} wrap={false}>
    <Text style={s.itemName}>{line.label}</Text>
    <Text style={s.itemDetail}>{mfcoLineDetail(line).toUpperCase()}</Text>
    <Text style={s.itemAmount}>{formatCents(line.amount)}</Text>
  </View>
);

function MenuRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.menuRow} wrap={false}>
      <Text style={s.menuLabel}>{label}</Text>
      <Text style={s.menuValue}>{value}</Text>
    </View>
  );
}

export function MfcoPdf({ quote, selections, guests, eventDate, preparedFor, issuedOn }: MfcoPdfData) {
  const salad = salads.find((item) => item.id === selections.salad);
  const chosenSides = sides.filter((item) => selections.sides.includes(item.id));
  const service = mfcoServiceLabel(selections);

  return (
    <Document title="Moveable Feast + Co. catering estimate" author="Moveable Feast + Co." creator="Moveable Feast + Co.">
      <Page size="LETTER" style={s.page}>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
        <Image src={path.join(ASSETS, "mfco-logo.png")} style={s.logo} />
        <Text style={s.tagline}>THOUGHTFUL  |  WHOLESOME  |  HAND-MADE</Text>

        <Text style={s.title}>
          Catering <Text style={s.titleItalic}>estimate</Text>
        </Text>
        <Text style={s.subtitle}>{mfcoHeading(guests, eventDate)}</Text>
        <View style={s.rule} />

        <View style={s.meta}>
          <View>
            <Text style={s.metaLabel}>PREPARED FOR</Text>
            <Text style={s.metaValue}>{preparedFor ?? " "}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.metaLabel}>ISSUED</Text>
            <Text style={s.metaValue}>{formatLongDate(issuedOn)}</Text>
          </View>
        </View>
        <View style={s.rule} />

        <Text style={s.included}>Included with dinner: {mfcoIncluded.join(" · ")}.</Text>
        <View style={s.rule} />

        {mfcoPdfSectionOrder.map((section) => {
          const lines = quote.lines.filter((line) => line.section === section);
          return (
            <Fragment key={section}>
              {/* Service, salad and sides sit just above dinner, after the appetizers. */}
              {section === "dinner" && (
                <View style={s.section} wrap={false}>
                  <Text style={s.sectionTitle}>THE MENU</Text>
                  <MenuRow label="SERVICE" value={service} />
                  {salad && <MenuRow label="SALAD" value={salad.name} />}
                  {chosenSides.length > 0 && <MenuRow label="SIDES" value={chosenSides.map((item) => item.name).join("; ")} />}
                </View>
              )}
              {lines.length > 0 && (
                <View style={s.section} wrap={false}>
                  <Text style={s.sectionTitle}>{sectionTitles[section]}</Text>
                  {lines.map(lineFor)}
                </View>
              )}
            </Fragment>
          );
        })}

        <View style={s.subtotals} wrap={false}>
          <View style={s.subtotalRow}>
            <Text style={s.subtotalLabel}>SUBTOTAL</Text>
            <Text style={s.subtotalAmount}>{formatCents(quote.subtotal)}</Text>
          </View>
          <View style={s.subtotalRow}>
            <Text style={s.subtotalLabel}>TAX ({MFCO_TAX_PERCENT}%)</Text>
            <Text style={s.subtotalAmount}>{formatCents(quote.tax)}</Text>
          </View>
        </View>

        <View style={s.totals} wrap={false}>
          <Text style={s.totalLabel}>ESTIMATED TOTAL</Text>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.totalAmount}>{formatCents(quote.total)}</Text>
            <Text style={s.perGuest}>{formatCents(quote.perGuest)} PER GUEST</Text>
          </View>
        </View>

        <View style={s.footer} wrap={false}>
          <Text style={s.footerMark}>MOVEABLE FEAST + CO.</Text>
          <Text>An estimate from the Moveable Feast + Co. menu. Final pricing is confirmed with Moveable Feast + Co.</Text>
        </View>
      </Page>
    </Document>
  );
}

export function renderMfcoPdf(data: MfcoPdfData): Promise<Buffer> {
  return renderToBuffer(<MfcoPdf {...data} />);
}
