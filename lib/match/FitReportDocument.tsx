import { Document, Link, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { FIT_LABEL, fitCounts } from "./report";
import type { MatchResult } from "./types";

const INK = "#111111";
const MUTED = "#555555";
const RULE = "#bbbbbb";
const WIN_ANSI_EXTRAS = new Set("–—‘’“”•…·×°€™".split(""));
const SWAPS: Record<string, string> = { "→": "->", "←": "<-", "≥": ">=", "≤": "<=", "✓": "", "✕": "" };

export function winAnsi(text: string): string {
  return [...text]
    .map((c) => (c.charCodeAt(0) <= 0xff || WIN_ANSI_EXTRAS.has(c) ? c : (SWAPS[c] ?? "")))
    .join("")
    .replace(/\s{2,}/g, " ")
    .trim();
}

const s = StyleSheet.create({
  page: {
    paddingTop: 34,
    paddingBottom: 40,
    paddingHorizontal: 40,
    fontFamily: "Helvetica",
    fontSize: 9,
    lineHeight: 1.3,
    color: INK,
  },
  title: { fontFamily: "Helvetica-Bold", fontSize: 16, lineHeight: 1.2 },
  meta: { marginTop: 3, color: MUTED, fontSize: 8.5 },
  summary: { marginTop: 10, fontSize: 10 },
  counts: { marginTop: 4, color: MUTED },
  head: {
    flexDirection: "row",
    marginTop: 14,
    paddingBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: INK,
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
  },
  row: { flexDirection: "row", paddingVertical: 5, borderBottomWidth: 0.6, borderBottomColor: RULE },
  status: { width: 58, fontFamily: "Helvetica-Bold", fontSize: 8 },
  req: { width: "32%", paddingRight: 8 },
  reqName: { fontFamily: "Helvetica-Bold" },
  priority: { color: MUTED, fontSize: 7.5, marginTop: 1 },
  evidence: { flex: 1 },
  quote: {},
  source: { color: MUTED, fontSize: 7.5, marginTop: 1, marginBottom: 3, textDecoration: "none" },
  none: { color: MUTED, fontFamily: "Helvetica-Oblique" },
  foot: { position: "absolute", bottom: 20, left: 40, right: 40, color: MUTED, fontSize: 7.5 },
});

export function FitReportDocument({
  result,
  origin,
  date,
  name,
}: {
  result: MatchResult;
  origin: string;
  date: string;
  name: string;
}) {
  return (
    <Document title={`${name} – Fit report`} author={name} creator={origin} producer="@react-pdf/renderer">
      <Page size="A4" style={s.page}>
        <Text style={s.title}>{`Fit report – ${name}`}</Text>
        <Text style={s.meta}>{`${date} · ${origin.replace(/^https?:\/\//, "")}`}</Text>
        <Text style={s.summary}>{winAnsi(result.summary)}</Text>
        <Text style={s.counts}>{`${fitCounts(result)} · ${
          result.mode === "ai" ? "AI-assisted extraction" : "keyword extraction"
        }`}</Text>
        <View style={s.head} fixed>
          <Text style={s.status}>STATUS</Text>
          <Text style={s.req}>REQUIREMENT</Text>
          <Text style={s.evidence}>EVIDENCE ON THE PORTFOLIO</Text>
        </View>
        {result.results.map((r) => (
          <View key={r.requirement} style={s.row} wrap={false}>
            <Text style={s.status}>{FIT_LABEL[r.match].toUpperCase()}</Text>
            <View style={s.req}>
              <Text style={s.reqName}>{winAnsi(r.requirement)}</Text>
              <Text style={s.priority}>{`${r.importance} priority`}</Text>
            </View>
            <View style={s.evidence}>
              {r.evidence.length === 0 ? (
                <Text style={s.none}>Nothing on the portfolio covers it.</Text>
              ) : (
                r.evidence.slice(0, 2).map((e) => (
                  <View key={e.text}>
                    <Text style={s.quote}>{`“${winAnsi(e.text)}”`}</Text>
                    <Link src={`${origin}${e.sourceUrl}`} style={s.source}>
                      {winAnsi(e.title)}
                    </Link>
                  </View>
                ))
              )}
            </View>
          </View>
        ))}
        <Text style={s.foot} fixed>
          Graded only from what is written on the portfolio, by literal evidence. Gaps are shown as gaps.
        </Text>
      </Page>
    </Document>
  );
}
