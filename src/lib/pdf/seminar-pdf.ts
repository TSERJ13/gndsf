import { currencyWord } from "@/lib/currency";
import PDFDocument from "pdfkit";
import type { SeminarParticipantRole } from "@prisma/client";
import { PDF_FONT_BOLD_B64, PDF_FONT_REGULAR_B64 } from "./fonts";
import { REG_STATUS_LABELS, REQUEST_STATUS_LABELS, ROLE_LABELS, examLabel, fmtDay, fmtDateTime, fmtTime } from "@/lib/seminars";
import type { Report } from "@/lib/seminar-report";

export type PdfKind = "summary" | "participants" | "studios" | "sheet" | "slots" | "judges" | "request" | "full";
export const PDF_TITLES: Record<PdfKind, string> = {
  summary: "ანალიტიკური ანგარიში",
  participants: "მონაწილეთა სია",
  studios: "სტუდიების ანგარიში",
  sheet: "რეგისტრაციის უწყისი (ხელმოწერებით)",
  slots: "ინდივიდუალური გაკვეთილის მოთხოვნები",
  judges: "სამსაჯო გამოცდა — მონაწილეები კატეგორიების მიხედვით",
  request: "ინდივიდუალური გაკვეთილების განრიგი",
  full: "სრული ანგარიში",
};

const RED = "#7a1620";
const INK = "#1b1b1b";
const MUTED = "#6b6b6b";
const LINE = "#d9d9d9";
const ZEBRA = "#f6f3ef";
const W = 515; // content width (A4 595 − 2×40)

type Doc = InstanceType<typeof PDFDocument>;
type Cell = string | { text: string; bold?: boolean; bar?: number };
type Col = { h: string; w: number; align?: "left" | "center" | "right" };

const dash = (v: string | null | undefined) => (v && v.trim() ? v : "—");

export async function buildSeminarPdf(
  r: Report,
  kind: PdfKind,
  opts: { role?: SeminarParticipantRole | null; requestId?: string | null } = {},
): Promise<Buffer> {
  const regular = Buffer.from(PDF_FONT_REGULAR_B64, "base64");
  // Pass the embedded font as the default so pdfkit never tries to load its bundled Helvetica
  // (those files are not available once the route is bundled on Vercel).
  const doc = new PDFDocument({
    font: regular as unknown as string,
    size: "A4",
    margin: 40,
    bufferPages: true,
    info: { Title: `${r.seminar.title} — ${PDF_TITLES[kind]}`, Author: "GNDSF" },
  });
  doc.registerFont("R", regular);
  doc.registerFont("B", Buffer.from(PDF_FONT_BOLD_B64, "base64"));
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));

  const bottom = () => doc.page.height - 52;
  const ensure = (h: number) => {
    if (doc.y + h > bottom()) doc.addPage();
  };

  // ── building blocks ─────────────────────────────────────────
  function banner(title: string, sub?: string) {
    const y = doc.y;
    doc.rect(40, y, W, sub ? 54 : 38).fill(RED);
    doc.fillColor("#fff").font("B").fontSize(15).text(title, 52, y + 10, { width: W - 24 });
    if (sub) doc.font("R").fontSize(9).fillColor("#f0d9db").text(sub, 52, y + 32, { width: W - 24 });
    doc.fillColor(INK);
    doc.y = y + (sub ? 54 : 38) + 14;
    doc.x = 40;
  }
  function h2(text: string, hint?: string) {
    ensure(40);
    doc.moveDown(0.4);
    doc.font("B").fontSize(11.5).fillColor(RED).text(text, 40, doc.y, { width: W, continued: !!hint });
    if (hint) doc.font("R").fontSize(9).fillColor(MUTED).text(`   ${hint}`);
    doc.moveDown(0.3);
    doc.fillColor(INK).font("R").fontSize(9);
    doc.x = 40;
  }
  function kpis(items: [string, string][]) {
    const per = 4;
    const gap = 8;
    const bw = (W - gap * (per - 1)) / per;
    for (let i = 0; i < items.length; i += per) {
      ensure(50);
      const y = doc.y;
      items.slice(i, i + per).forEach(([label, value], j) => {
        const x = 40 + j * (bw + gap);
        doc.roundedRect(x, y, bw, 42, 5).lineWidth(0.8).strokeColor(LINE).fillAndStroke("#fbfaf8", LINE);
        doc.fillColor(RED).font("B").fontSize(17).text(value, x + 9, y + 6, { width: bw - 18 });
        doc.fillColor(MUTED).font("R").fontSize(8).text(label, x + 9, y + 28, { width: bw - 18 });
      });
      doc.y = y + 42 + gap;
    }
    doc.fillColor(INK).font("R").fontSize(9);
    doc.x = 40;
  }
  function table(cols: Col[], rows: Cell[][], opts2: { empty?: string } = {}) {
    const pad = 4;
    const text = (c: Cell) => (typeof c === "string" ? c : c.text);
    const head = () => {
      const y = doc.y;
      doc.rect(40, y, W, 20).fill("#2b2b2b");
      let x = 40;
      doc.fillColor("#fff").font("B").fontSize(8);
      for (const c of cols) {
        doc.text(c.h, x + pad, y + 6, { width: c.w - pad * 2, align: c.align ?? "left", lineBreak: false });
        x += c.w;
      }
      doc.y = y + 20;
      doc.fillColor(INK).font("R").fontSize(9);
    };
    ensure(50);
    head();
    if (rows.length === 0) {
      doc.font("R").fontSize(9).fillColor(MUTED).text(opts2.empty ?? "მონაცემები არ არის", 40 + pad, doc.y + 6);
      doc.y += 22;
      doc.fillColor(INK);
      return;
    }
    rows.forEach((row, i) => {
      doc.font("R").fontSize(9);
      const h = Math.max(
        20,
        ...row.map((c, j) => {
          const cell = typeof c === "string" ? c : c;
          const t = text(cell);
          return doc.heightOfString(t, { width: cols[j].w - pad * 2 }) + 9;
        }),
      );
      if (doc.y + h > bottom()) {
        doc.addPage();
        head();
      }
      const y = doc.y;
      if (i % 2 === 0) doc.rect(40, y, W, h).fill(ZEBRA);
      doc.fillColor(INK);
      let x = 40;
      row.forEach((c, j) => {
        const cell = typeof c === "string" ? { text: c } : c;
        doc.font(cell.bold ? "B" : "R").fontSize(9).fillColor(INK);
        if (cell.bar !== undefined) {
          const bw = cols[j].w - pad * 2;
          doc.text(cell.text, x + pad, y + 4, { width: bw, align: cols[j].align ?? "left", lineBreak: false });
          doc.rect(x + pad, y + h - 8, bw, 4).fill("#e6e1da");
          doc.rect(x + pad, y + h - 8, (bw * Math.min(100, cell.bar)) / 100, 4).fill(cell.bar >= 100 ? "#b3261e" : RED);
          doc.fillColor(INK);
        } else {
          doc.text(cell.text, x + pad, y + 5, { width: cols[j].w - pad * 2, align: cols[j].align ?? "left" });
        }
        x += cols[j].w;
      });
      doc.moveTo(40, y + h).lineTo(40 + W, y + h).lineWidth(0.4).strokeColor(LINE).stroke();
      doc.y = y + h;
    });
    doc.moveDown(0.6);
    doc.x = 40;
  }

  const s = r.seminar;
  const sub = `${s.city}${s.venue ? ` · ${s.venue}` : ""} · ${fmtDay(s.startDate)} – ${fmtDay(s.endDate)}`;

  // ── sections ───────────────────────────────────────────────
  function summary() {
    banner(`${s.title}`, `${PDF_TITLES.summary} · ${sub}`);
    const t = r.totals;
    kpis([
      ["უნიკალური მონაწილე", String(t.people)],
      ["ათლეტი", String(t.byRole.ATHLETE)],
      ["მწვრთნელი", String(t.byRole.COACH)],
      ["მსაჯი", String(t.byRole.JUDGE)],
      ["სტუდია / კლუბი", String(t.studios)],
      ["რეგისტრაცია სულ", String(t.regs)],
      ["ინდივიდ. მოთხოვნა", String(t.requests)],
      ["გამოცდა 3 / 2 / 1 კატ.", `${t.examByCategory[3]} / ${t.examByCategory[2]} / ${t.examByCategory[1]}`],
    ]);
    h2("რეგისტრაციების სტატუსი");
    table(
      [{ h: "სტატუსი", w: 215 }, { h: "რაოდენობა", w: 150, align: "right" }, { h: "წილი", w: 150, align: "right" }],
      (Object.keys(t.status) as (keyof typeof t.status)[]).map((k) => [
        REG_STATUS_LABELS[k],
        String(t.status[k]),
        t.regs ? `${Math.round((t.status[k] / t.regs) * 100)}%` : "—",
      ]),
    );
    h2("სტუდიები / კლუბები", "ტოპ 15 მონაწილეთა რაოდენობით");
    table(
      [{ h: "სტუდია", w: 235 }, { h: "ადამიანი", w: 70, align: "center" }, { h: "ათლეტი", w: 70, align: "center" }, { h: "მწვრთნელი", w: 70, align: "center" }, { h: "მსაჯი", w: 70, align: "center" }],
      r.studios.slice(0, 15).map((x) => [x.name, { text: String(x.people.length), bold: true }, String(x.byRole.ATHLETE), String(x.byRole.COACH), String(x.byRole.JUDGE)]),
    );
    h2("ინდივიდუალური მოთხოვნები სტატუსით");
    table(
      [{ h: "სტატუსი", w: 215 }, { h: "რაოდენობა", w: 150, align: "right" }],
      (Object.keys(t.requestsByStatus) as (keyof typeof t.requestsByStatus)[]).map((k) => [REQUEST_STATUS_LABELS[k], String(t.requestsByStatus[k])]),
    );
    if (r.finance.priced) {
      h2("ფინანსები", `სულ ${r.finance.total} ${currencyWord(r.seminar.currency)} · დადასტურებული ${r.finance.paid} ${currencyWord(r.seminar.currency)}`);
      table(
        [{ h: "მიმართულება", w: 215 }, { h: "რაოდენობა", w: 70, align: "right" }, { h: `ფასი (${currencyWord(r.seminar.currency)})`, w: 90, align: "right" }, { h: `ჯამი (${currencyWord(r.seminar.currency)})`, w: 140, align: "right" }],
        r.finance.items.filter((x) => x.count > 0 || x.unit > 0).map((x) => [x.label, String(x.count), String(x.unit), { text: String(x.amount), bold: true }]),
      );
      h2("შემოსავალი სტუდიების მიხედვით");
      table(
        [{ h: "სტუდია", w: 285 }, { h: "ადამიანი", w: 90, align: "center" }, { h: `ჯამი (${currencyWord(r.seminar.currency)})`, w: 140, align: "right" }],
        [...r.studios].sort((a, b) => b.amount - a.amount).filter((x) => x.amount > 0).map((x) => [x.name, String(x.people.length), { text: String(x.amount), bold: true }]),
      );
    }
    h2("რეგისტრაციის დინამიკა დღეების მიხედვით");
    table(
      [{ h: "დღე", w: 215 }, { h: "რეგისტრაცია", w: 150, align: "right" }, { h: "ინდივიდუალური", w: 150, align: "right" }],
      r.timeline.map((x) => [fmtDay(new Date(`${x.day}T12:00:00+04:00`)), String(x.regs), String(x.slots)]),
    );
  }

  function participants() {
    const roles = opts.role ? [opts.role] : (["ATHLETE", "COACH"] as SeminarParticipantRole[]);
    banner(`${s.title}`, `${PDF_TITLES.participants}${opts.role ? ` · ${ROLE_LABELS[opts.role]}` : ""} · ${sub}`);
    for (const role of roles) {
      const list = r.people.filter((p) => p.roles.has(role));
      h2(ROLE_LABELS[role], `${list.length} ადამიანი`);
      const judge = role === "JUDGE";
      table(
        judge
          ? [{ h: "№", w: 28, align: "center" }, { h: "სახელი გვარი", w: 150 }, { h: "ტელეფონი", w: 90 }, { h: "გამოცდა", w: 90 }, { h: "რეგისტრაცია", w: 157 }]
          : [{ h: "№", w: 28, align: "center" }, { h: "სახელი გვარი", w: 170 }, { h: "სტუდია / კლუბი", w: 150 }, { h: "ტელეფონი", w: 85 }, { h: "რეგისტრაცია", w: 82 }],
        list.map((p, i) => judge
          ? [String(i + 1), { text: p.name, bold: true }, dash(p.phone), p.exam ? examLabel(p.exam) : "—", fmtDateTime(p.firstSeen).split(",")[0]]
          : [String(i + 1), { text: p.name, bold: true }, dash(p.club), dash(p.phone), fmtDateTime(p.firstSeen).split(",")[0]]),
        { empty: "ჯერ არავინ" },
      );
    }
  }

  function studios() {
    banner(`${s.title}`, `${PDF_TITLES.studios} · ${sub}`);
    for (const st of r.studios) {
      ensure(70);
      h2(st.name, `${st.people.length} ადამიანი · ათლეტი ${st.byRole.ATHLETE} · მწვრთნელი ${st.byRole.COACH} · მსაჯი ${st.byRole.JUDGE}${r.finance.priced ? ` · ${st.amount} ${currencyWord(r.seminar.currency)}` : ""}`);
      table(
        [{ h: "№", w: 28, align: "center" }, { h: "სახელი გვარი", w: 170 }, { h: "როლი", w: 105 }, { h: "ტელეფონი", w: 85 }, { h: "გამოცდა / ინდივიდ.", w: 127, align: "center" }],
        st.people.map((p, i) => [
          String(i + 1),
          { text: p.name, bold: true },
          [...p.roles].map((x) => ROLE_LABELS[x]).join(", "),
          dash(p.phone),
          [p.exam ? examLabel(p.exam) : "", p.requests ? "ინდივიდ." : ""].filter(Boolean).join(" · ") || "—",
        ]),
      );
    }
    if (r.studios.length === 0) doc.text("ჯერ არავინ დარეგისტრირებულა.", 40);
  }

  function sheet() {
    const roles = opts.role ? [opts.role] : (["ATHLETE", "COACH", "JUDGE"] as SeminarParticipantRole[]);
    roles.forEach((role, idx) => {
      if (idx > 0) doc.addPage();
      const list = r.people.filter((p) => p.roles.has(role));
      banner(`${s.title}`, `${ROLE_LABELS[role]} · რეგისტრაციის უწყისი · ${sub}`);
      table(
        [{ h: "№", w: 26, align: "center" }, { h: "სახელი გვარი", w: 150 }, { h: "სტუდია", w: 120 }, { h: "ტელეფონი", w: 85 }, { h: "ხელმოწერა", w: 134 }],
        list.map((p, i) => [String(i + 1), { text: p.name, bold: true }, dash(p.club), dash(p.phone), ""]),
        { empty: "რეგისტრირებული არ არის" },
      );
    });
  }

  function judges() {
    banner(`${s.title}`, `${PDF_TITLES.judges} · ${sub}`);
    const list = r.people.filter((p) => p.roles.has("JUDGE"));
    const cats = [3, 2, 1];
    let any = false;
    for (const c of cats) {
      const group = list.filter((p) => p.exam === c).sort((a, b) => a.name.localeCompare(b.name, "ka"));
      if (!group.length) continue;
      any = true;
      ensure(70);
      h2(examLabel(c), `${group.length} ადამიანი`);
      table(
        [{ h: "№", w: 28, align: "center" }, { h: "სახელი გვარი", w: 200 }, { h: "ტელეფონი", w: 110 }, { h: "ელფოსტა", w: 177 }],
        group.map((p, i) => [String(i + 1), { text: p.name, bold: true }, dash(p.phone), dash(p.email)]),
      );
    }
    const none = list.filter((p) => !p.exam);
    if (none.length) {
      any = true;
      h2("კატეგორია არ არის მითითებული", `${none.length} ადამიანი`);
      table(
        [{ h: "№", w: 28, align: "center" }, { h: "სახელი გვარი", w: 200 }, { h: "ტელეფონი", w: 110 }, { h: "ელფოსტა", w: 177 }],
        none.map((p, i) => [String(i + 1), { text: p.name, bold: true }, dash(p.phone), dash(p.email)]),
      );
    }
    if (!any) doc.text("ჯერ არავინ დარეგისტრირებულა სამსაჯო გამოცდაზე.", 40);
  }

  // Timetable of every scheduled lesson (sorted by time) + requests still waiting for a time.
  function slots() {
    banner(`${s.title}`, `${PDF_TITLES.slots} · ${sub}`);
    const lessons = s.requests
      .filter((q) => q.status === "SCHEDULED")
      .flatMap((q) => {
        const list = q.lessonSlots.length ? q.lessonSlots : q.scheduledStart && q.scheduledEnd ? [{ startsAt: q.scheduledStart, endsAt: q.scheduledEnd, coach: q.coach, hall: null }] : [];
        return list.map((l, i) => ({ q, l, n: i + 1, of: list.length }));
      })
      .sort((a, b) => a.l.startsAt.getTime() - b.l.startsAt.getTime());
    h2("განრიგი", `${lessons.length} გაკვეთილი`);
    table(
      [{ h: "№", w: 24, align: "center" }, { h: "თარიღი", w: 70 }, { h: "დრო", w: 62 }, { h: "ლექტორი", w: 92 }, { h: "დარბაზი", w: 54 }, { h: "მონაწილე", w: 130 }, { h: "სტუდია / ტელეფონი", w: 83 }],
      lessons.map(({ q, l, n, of }, i) => [
        String(i + 1),
        fmtDay(l.startsAt),
        `${fmtTime(l.startsAt)}–${fmtTime(l.endsAt)}`,
        dash((l.coach ?? q.coach)?.name),
        dash(l.hall?.name),
        { text: `${q.fullName ?? "—"}${q.partnerName ? ` + ${q.partnerName}` : ""}${of > 1 ? ` (${n}/${of})` : ""}`, bold: true },
        [q.clubName, q.contactPhone].filter(Boolean).join(" · ") || "—",
      ]),
      { empty: "დაგეგმილი გაკვეთილები ჯერ არ არის" },
    );
    const waiting = s.requests.filter((q) => q.status !== "SCHEDULED");
    if (waiting.length) {
      h2("დაუგეგმავი მოთხოვნები", `${waiting.length}`);
      table(
        [{ h: "№", w: 26, align: "center" }, { h: "სახელი გვარი", w: 150 }, { h: "სტუდია", w: 100 }, { h: "ტელეფონი", w: 100 }, { h: "გაკვეთილი", w: 60, align: "center" }, { h: "სტატუსი", w: 79 }],
        waiting.map((q, i) => [
          String(i + 1),
          { text: `${q.fullName ?? "—"}${q.partnerName ? ` + ${q.partnerName}` : ""}`, bold: true },
          dash(q.clubName),
          dash(q.contactPhone),
          String(q.lessons),
          REQUEST_STATUS_LABELS[q.status],
        ]),
      );
    }
  }

  // One person's lesson table (also attached to the schedule e-mail).
  function request() {
    const q = s.requests.find((x) => x.id === opts.requestId);
    banner(`${s.title}`, `${PDF_TITLES.request} · ${sub}`);
    if (!q) { doc.text("მოთხოვნა ვერ მოიძებნა.", 40); return; }
    h2(`${q.fullName ?? "—"}${q.partnerName ? ` + ${q.partnerName}` : ""}`);
    const facts: [string, string][] = [
      ["სტუდია", dash(q.clubName)],
      ["ტელეფონი", dash(q.contactPhone)],
      ["ელფოსტა", dash(q.email)],
      ["გაკვეთილების რაოდენობა", String(q.lessons)],
      ["სტატუსი", REQUEST_STATUS_LABELS[q.status]],
    ];
    for (const [k, v] of facts) {
      doc.font("R").fontSize(9).fillColor(MUTED).text(`${k}: `, 40, doc.y, { continued: true });
      doc.fillColor(INK).font("B").text(v);
    }
    doc.moveDown(0.8);
    doc.font("R").fillColor(INK);
    const list = q.lessonSlots.length ? q.lessonSlots : q.scheduledStart && q.scheduledEnd ? [{ startsAt: q.scheduledStart, endsAt: q.scheduledEnd, coach: q.coach, hall: null }] : [];
    table(
      [{ h: "№", w: 30, align: "center" }, { h: "თარიღი", w: 130 }, { h: "დრო", w: 90 }, { h: "ლექტორი", w: 160 }, { h: "დარბაზი", w: 105 }],
      list.map((l, i) => [String(i + 1), fmtDay(l.startsAt), `${fmtTime(l.startsAt)}–${fmtTime(l.endsAt)}`, dash((l.coach ?? q.coach)?.name), dash(l.hall?.name)]),
      { empty: "დრო ჯერ არ არის დადგენილი" },
    );
    if (q.adminNote) { h2("შენიშვნა"); doc.font("R").fontSize(9).text(q.adminNote, 40, doc.y, { width: W }); }
  }

  switch (kind) {
    case "summary": summary(); break;
    case "participants": participants(); break;
    case "studios": studios(); break;
    case "sheet": sheet(); break;
    case "slots": slots(); break;
    case "request": request(); break;
    case "judges": judges(); break;
    case "full":
      summary(); doc.addPage();
      participants(); doc.addPage();
      judges(); doc.addPage();
      studios(); doc.addPage();
      sheet(); doc.addPage();
      slots();
      break;
  }

  // footer on every page
  const range = doc.bufferedPageRange();
  const stamp = new Intl.DateTimeFormat("ka-GE", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tbilisi" }).format(new Date());
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    doc.page.margins.bottom = 0;
    doc.moveTo(40, doc.page.height - 38).lineTo(40 + W, doc.page.height - 38).lineWidth(0.5).strokeColor(LINE).stroke();
    doc.font("R").fontSize(7.5).fillColor(MUTED)
      .text(`GNDSF · საქართველოს სპორტცეკვების ეროვნული ფედერაცია · ${stamp}`, 40, doc.page.height - 30, { width: W - 60, lineBreak: false })
      .text(`${i + 1} / ${range.count}`, 40 + W - 60, doc.page.height - 30, { width: 60, align: "right", lineBreak: false });
  }
  doc.end();
  return done;
}
