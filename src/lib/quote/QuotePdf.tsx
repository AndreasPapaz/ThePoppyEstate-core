/**
 * The PDF quote, laid out like the venue's sample quote. Server only:
 * rendered by the saveQuote Server Action with @react-pdf/renderer.
 */
import path from "node:path";
import { Document, Font, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import { barMinimums, isWedding, quoteCopy, rentalIncludesCopy, venueAddOns } from "@/content/pricing";
import { formatLongDate, type IsoDate } from "./dates";
import type { HandoffDetails } from "./handoff";
import { formatMoney, type LineItem, type Quote, type QuoteEvent } from "./pricing";

/** Fonts and logo are read from disk; next.config.ts traces this folder into the server bundle. */
export const ASSETS = path.join(process.cwd(), "src/lib/quote/assets");

Font.register({
  family: "DM Sans",
  fonts: [
    { src: path.join(ASSETS, "dm-sans-regular.ttf"), fontWeight: 400 },
    { src: path.join(ASSETS, "dm-sans-bold.ttf"), fontWeight: 700 },
  ],
});
// Keep words whole; react-pdf hyphenates by default.
Font.registerHyphenationCallback((word) => [word]);

export const color = {
  page: "#fdfbf3",
  green: "#435245",
  brown: "#9a7d62",
  text: "#4b4b47",
  muted: "#8a8a84",
  rule: "#b9b9b0",
};

export const styles = StyleSheet.create({
  page: { backgroundColor: color.page, paddingVertical: 26, paddingHorizontal: 44, fontFamily: "DM Sans", fontSize: 9.5, color: color.text },
  logo: { width: 92, alignSelf: "center", marginBottom: 10 },
  rule: { borderBottomWidth: 1, borderBottomColor: color.rule },
  heading: { fontSize: 13.5, fontWeight: 700, color: color.green, textAlign: "center", letterSpacing: 0.6, paddingVertical: 7 },
  intro: { fontSize: 8.5, lineHeight: 1.4, marginTop: 9, marginBottom: 8 },
  meta: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6, fontSize: 8.5, lineHeight: 1.4 },
  metaLabel: { color: color.brown, fontWeight: 700, letterSpacing: 0.5 },
  section: { flexDirection: "row", paddingVertical: 7, borderTopWidth: 1, borderTopColor: color.rule },
  sectionTitleCol: { width: "38%", paddingRight: 12 },
  sectionTitle: { fontSize: 11.5, fontWeight: 700, color: color.brown, letterSpacing: 0.6 },
  footnote: { fontSize: 8.5, color: color.brown, marginTop: 3, lineHeight: 1.35 },
  linesCol: { width: "62%" },
  line: { flexDirection: "row", alignItems: "flex-end", marginBottom: 3 },
  lineLabel: { fontSize: 10.5, letterSpacing: 0.4 },
  inlineDetail: { fontSize: 8, color: color.muted, letterSpacing: 0 },
  lineDetail: { fontSize: 8, color: color.muted, marginBottom: 4, marginTop: -2 },
  lineDetailBold: { fontSize: 8.5, fontWeight: 700, color: color.text, marginBottom: 4, marginTop: -2 },
  leader: { flexGrow: 1, borderBottomWidth: 0.75, borderBottomColor: color.text, borderBottomStyle: "dashed", marginHorizontal: 5, marginBottom: 3 },
  amount: { fontSize: 10.5 },
  notAdded: { fontSize: 10.5, color: color.muted, letterSpacing: 0.4 },
  totalLabel: { fontSize: 11, fontWeight: 700, letterSpacing: 0.4, color: color.text },
  totalAmount: { fontSize: 11, fontWeight: 700 },
  notes: { marginTop: 7, fontSize: 8.5, lineHeight: 1.4 },
  terms: { marginTop: 8, fontSize: 8, color: color.muted, textAlign: "center", lineHeight: 1.4 },
});

export type QuotePdfData = {
  quote: Quote;
  /** The event as quoted. */
  event: QuoteEvent;
  /** Contact details from the inquiry; a staff quote may have none. */
  details: Pick<HandoffDetails, "firstName" | "lastName" | "fianceName" | "fianceLastName" | "phone"> & {
    email?: string;
    /** Staff quotes: the name typed in "Prepared for", shown in place of the inquiry names. */
    preparedFor?: string;
  };
  issuedOn: IsoDate;
  validThrough: IsoDate;
};

/** "WEDDING QUOTE | June 12, 2027 | 150 GUESTS". */
export function quoteHeading(event: Pick<QuoteEvent, "eventType" | "eventDate" | "guestCount">): string {
  const kind = event.eventType === "Wedding" ? "WEDDING QUOTE" : "EVENT QUOTE";
  return `${kind} | ${formatLongDate(event.eventDate)} | ${event.guestCount} GUESTS`;
}

/** Details up to this length ("$15 × 150 guests") sit on the line itself; longer ones go underneath. */
const INLINE_DETAIL_MAX = 22;

export function Line({ label, amount, detail, bold = false }: { label: string; amount: string; detail?: string; bold?: boolean }) {
  const inline = detail && detail.length <= INLINE_DETAIL_MAX;
  return (
    <View wrap={false}>
      <View style={styles.line}>
        <Text style={bold ? styles.totalLabel : styles.lineLabel}>
          {label.toUpperCase()}
          {inline && <Text style={styles.inlineDetail}>{`  ${detail}`}</Text>}
        </Text>
        <View style={styles.leader} />
        <Text style={bold ? styles.totalAmount : styles.amount}>{amount}</Text>
      </View>
      {detail && !inline && <Text style={bold ? styles.lineDetailBold : styles.lineDetail}>{detail}</Text>}
    </View>
  );
}

function Placeholder({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line} wrap={false}>
      <Text style={styles.lineLabel}>{label.toUpperCase()}</Text>
      <View style={styles.leader} />
      <Text style={styles.notAdded}>{value.toUpperCase()}</Text>
    </View>
  );
}

export function Section({ title, footnotes = [], children }: { title: string; footnotes?: string[]; children: React.ReactNode }) {
  return (
    <View style={styles.section} wrap={false}>
      <View style={styles.sectionTitleCol}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {footnotes.map((note) => (
          <Text key={note} style={styles.footnote}>
            ** {note}
          </Text>
        ))}
      </View>
      <View style={styles.linesCol}>{children}</View>
    </View>
  );
}

const itemLine = (item: LineItem) => (
  <Line key={item.id} label={item.label} amount={formatMoney(item.amount)} detail={item.detail} bold={item.emphasis} />
);

export function QuotePdf({ quote, event, details, issuedOn, validThrough }: QuotePdfData) {
  const byId = new Map(quote.lineItems.map((item) => [item.id, item]));
  const barLines = quote.lineItems.filter((i) => i.section === "bar");
  const otherLines = quote.lineItems.filter((i) => i.section === "other");
  const names = details.preparedFor || [[details.firstName, details.lastName].filter(Boolean).join(" "), [details.fianceName, details.fianceLastName].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(" & ");

  return (
    <Document title="The Poppy Estate quote" author="The Poppy Estate" creator="The Poppy Estate">
      <Page size="LETTER" style={styles.page}>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
        <Image src={path.join(ASSETS, "logo.png")} style={styles.logo} />
        <View style={styles.rule} />
        <Text style={styles.heading}>{quoteHeading(event)}</Text>
        <View style={styles.rule} />
        <Text style={styles.intro}>{rentalIncludesCopy(event.eventType, { pdf: true, holidayFee: !quote.holidayFeeWaived })}</Text>

        <View style={styles.meta}>
          <View>
            <Text style={styles.metaLabel}>PREPARED FOR</Text>
            {names && <Text>{names}</Text>}
            {(details.email || details.phone) && <Text>{[details.email, details.phone].filter(Boolean).join(" · ")}</Text>}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text>Issued {formatLongDate(issuedOn)}</Text>
            <Text>Valid through {formatLongDate(validThrough)}</Text>
          </View>
        </View>

        <Section title="VENUE RENTAL">
          {itemLine(byId.get("venue-rental")!)}
          {byId.has("holiday-fee") && itemLine(byId.get("holiday-fee")!)}
          {isWedding(event.eventType)
            ? venueAddOns.map((addOn) => {
                const item = byId.get(addOn.id);
                return item ? itemLine(item) : <Placeholder key={addOn.id} label={addOn.label} value="Not added" />;
              })
            : byId.has("extra-hours") && itemLine(byId.get("extra-hours")!)}
          {byId.has("outside-catering") && itemLine(byId.get("outside-catering")!)}
          {byId.has("venue-discount") && itemLine(byId.get("venue-discount")!)}
        </Section>

        <Section title="BEVERAGE PACKAGE" footnotes={[`${formatMoney(barMinimums[event.eventType])} minimum`]}>
          {barLines.map(itemLine)}
        </Section>

        {otherLines.length > 0 && <Section title="ADDITIONAL ITEMS">{otherLines.map(itemLine)}</Section>}

        <Section title="TOTAL">
          <Line label="Subtotal" amount={formatMoney(quote.subtotal)} bold />
          <Line label="Alcohol tax" amount={formatMoney(quote.alcoholTax)} bold />
          <Line label="Total" amount={formatMoney(quote.total)} bold />
        </Section>
        <View style={styles.rule} />

        {quote.notes.length > 0 && (
          <View style={styles.notes}>
            {quote.notes.map((note) => (
              <Text key={note}>• {note}</Text>
            ))}
          </View>
        )}
        <Text style={styles.terms}>
          {quoteCopy.terms} Valid through {formatLongDate(validThrough)}. Questions? hello@thepoppyestate.com
        </Text>
      </Page>
    </Document>
  );
}

export function renderQuotePdf(data: QuotePdfData): Promise<Buffer> {
  return renderToBuffer(<QuotePdf {...data} />);
}
