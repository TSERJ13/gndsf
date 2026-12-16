import { currencyWord } from "@/lib/currency";
import { createReport, MUTED } from "./kit";
import type { TournamentReport } from "@/lib/tournament-report";

export type TournamentPdfKind = "startlist" | "clubs" | "summary" | "schedule";
export const TOURNAMENT_PDF_TITLES: Record<TournamentPdfKind, string> = {
  startlist: "სასტარტო სია",
  clubs: "კლუბების ანგარიში",
  summary: "შემაჯამებელი ანგარიში",
  schedule: "გრაფიკი",
};

const day = (d: Date) => new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
const shortDay = (d: Date) => new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "long", timeZone: "UTC" }).format(d);

export async function buildTournamentPdf(r: TournamentReport, kind: TournamentPdfKind, opts: { singleClub?: boolean } = {}) {
  const c = r.comp;
  const sub = `${c.city}${c.venue ? ` · ${c.venue}` : ""} · ${day(c.startDate)}${c.endDate && c.endDate.getTime() !== c.startDate.getTime() ? ` – ${day(c.endDate)}` : ""}`;
  const k = createReport(`${c.name} — ${TOURNAMENT_PDF_TITLES[kind]}`);
  const money = (n: number) => `${n} ${currencyWord(c.currency)}`;

  if (kind === "startlist") {
    k.banner(c.name, `${TOURNAMENT_PDF_TITLES.startlist} · ${sub}`);
    const withEntries = r.categories.filter((x) => x.entries.length > 0);
    if (!withEntries.length) k.note("ჯერ რეგისტრაცია არ არის.");
    for (const cat of withEntries) {
      const when = [cat.day ? shortDay(cat.day) : "", cat.startTime ?? ""].filter(Boolean).join(" ");
      k.h2(`${cat.number}. ${cat.name}`, [cat.years, cat.dances, when, `${cat.entries.length} მონაწ.`].filter(Boolean).join(" · "), 90);
      k.table(
        [{ h: "№", w: 34, align: "center" }, { h: "მონაწილე", w: 211 }, { h: "დაბ.", w: 70, align: "center" }, { h: "კლუბი", w: 200 }],
        cat.entries.map((e) => [e.start ? { text: String(e.start), bold: true } : "", { text: e.name, bold: true }, e.birth, e.club]),
      );
    }
  }

  if (kind === "clubs") {
    k.banner(opts.singleClub && r.clubs[0] ? r.clubs[0].name : c.name, `${opts.singleClub ? `${c.name} · ` : ""}${opts.singleClub ? "რეგისტრაციები და გადასახდელი" : TOURNAMENT_PDF_TITLES.clubs} · ${sub}`);
    if (!opts.singleClub) {
      k.kpis([["კლუბი", String(r.clubs.length)], ["ჯამი", money(r.total)], ["ორგანიზატორმა მიიღო", money(r.received)], ["დარჩენილი", money(r.total - r.received)]]);
      k.h2("ჯამები კლუბების მიხედვით");
      k.table(
        [{ h: "კლუბი", w: 175 }, { h: "მონაწ.", w: 50, align: "center" }, { h: "რეგ.", w: 45, align: "center" }, { h: "ჯამი", w: 60, align: "right" }, { h: "კლუბმა შეაგროვა", w: 65, align: "right" }, { h: "მიღებული", w: 60, align: "right" }, { h: "დარჩა", w: 60, align: "right" }],
        r.clubs.map((x) => [x.name, String(x.people), String(x.entries.length), { text: money(x.total), bold: true }, money(x.collected), money(x.received), { text: money(x.due), bold: x.due > 0, color: x.due > 0 ? "#b3261e" : undefined }]),
      );
    }
    r.clubs.forEach((x, i) => {
      if (!opts.singleClub && i === 0) k.doc.addPage();
      k.h2(x.name, `${x.entries.length} რეგისტრაცია · ჯამი ${money(x.total)} · შეგროვებული ${money(x.collected)} · გადაცემული ${money(x.received)}`, 90);
      k.table(
        [{ h: "მონაწილე", w: 170 }, { h: "კატეგორია", w: 210 }, { h: "ფასი", w: 60, align: "right" }, { h: "კლუბს", w: 75, align: "center" }],
        x.entries.map((e) => [e.name, `${e.catNo}. ${e.catName}`, money(e.fee), e.paid ? { text: "მოიტანა", color: "#1f7a3a" } : { text: "არ მოუტანია", color: MUTED }]),
      );
      if (opts.singleClub) {
        k.ensure(40);
        k.doc.font("B").fontSize(12).fillColor("#1b1b1b").text(`ორგანიზატორს გადაცემული: ${money(x.received)}   ·   დარჩენილი: ${money(x.due)}`, 40, k.doc.y, { width: 515, align: "right" });
      }
    });
    if (!r.clubs.length) k.note("ჯერ რეგისტრაცია არ არის.");
  }

  if (kind === "summary") {
    k.banner(c.name, `${TOURNAMENT_PDF_TITLES.summary} · ${sub}`);
    k.kpis([
      ["მონაწილე (ერთეული)", String(r.people)],
      ["რეგისტრაცია", String(r.rows.length)],
      ["კლუბი", String(r.clubs.length)],
      ["კატეგორია (აქტიური)", `${r.categories.filter((x) => x.entries.length).length} / ${r.categories.length}`],
      ["ჯამი", money(r.total)],
      ["კლუბებმა შეაგროვეს", money(r.collected)],
      ["ორგანიზატორმა მიიღო", money(r.received)],
      ["დარჩენილი", money(r.total - r.received)],
    ]);
    k.h2("კატეგორიები");
    k.table(
      [{ h: "№", w: 28, align: "center" }, { h: "კატეგორია", w: 197 }, { h: "წლები", w: 80 }, { h: "დღე", w: 70 }, { h: "მონ.", w: 45, align: "center" }, { h: "ფასი", w: 45, align: "right" }, { h: "ჯამი", w: 50, align: "right" }],
      r.categories.map((x) => [
        String(x.number),
        `${x.name}\n${x.group}`,
        x.years,
        [x.day ? shortDay(x.day) : "", x.startTime ?? ""].filter(Boolean).join(" "),
        { text: String(x.entries.length), bold: x.entries.length > 0 },
        x.fee != null ? money(x.fee) : "",
        money(x.entries.reduce((s, e) => s + e.fee, 0)),
      ]),
    );
  }

  if (kind === "schedule") {
    const who = opts.singleClub && r.clubs[0] ? r.clubs[0].name : c.name;
    k.banner(who, `${opts.singleClub ? `${c.name} · ` : ""}${TOURNAMENT_PDF_TITLES.schedule} · ${sub}`);
    const list = r.categories
      .flatMap((cat) => cat.entries.map((e) => ({ cat, e })))
      .sort(
        (a, b) =>
          (a.cat.day?.getTime() ?? Infinity) - (b.cat.day?.getTime() ?? Infinity) ||
          (a.cat.startTime ?? "99").localeCompare(b.cat.startTime ?? "99") ||
          a.cat.number - b.cat.number,
      );
    if (!list.length) k.note("ჯერ რეგისტრაცია არ არის.");
    const days = [...new Set(list.map((x) => (x.cat.day ? day(x.cat.day) : "დღე ჯერ არ არის")))];
    for (const d of days) {
      const rows = list.filter((x) => (x.cat.day ? day(x.cat.day) : "დღე ჯერ არ არის") === d);
      k.h2(d, `${rows.length} გამოსვლა`, 90);
      k.table(
        [{ h: "დრო", w: 50, align: "center" }, { h: "№", w: 40, align: "center" }, { h: "მონაწილე", w: 200 }, { h: "კატეგორია", w: 225 }],
        rows.map(({ cat, e }) => [{ text: cat.startTime ?? "—", bold: true }, e.start ? { text: String(e.start), bold: true } : "", { text: e.name, bold: true }, `${cat.number}. ${cat.name}`]),
      );
    }
  }

  return k.finish();
}
