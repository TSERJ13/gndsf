import PDFDocument from "pdfkit";
import type { SeminarParticipantRole } from "@prisma/client";
import { PDF_FONT_BOLD_B64, PDF_FONT_REGULAR_B64 } from "./fonts";
import { DISCIPLINE_GE, KIND_LABELS, REG_STATUS_LABELS, ROLE_LABELS, dayKey, fmtDay, fmtDateTime, fmtTime } from "@/lib/seminars";
import type { Report } from "@/lib/seminar-report";

export type PdfKind = "summary" | "participants" | "studios" | "sessions" | "slots" | "full";
export const PDF_TITLES: Record<PdfKind, string> = {
  summary: "ანალიტიკური ანგარიში",
  participants: "მონაწილეთა სია",
  studios: "სტუდიების ანგარიში",
  sessions: "სესიების უწყისები",
  slots: "ინდივიდუალური გაკვეთილების გრაფიკი",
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
  opts: { role?: SeminarParticipantRole | null; sessionId?: string | null } = {},
): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    margin: 40,
    bufferPages: true,
    info: { Title: `${r.seminar.title} — ${PDF_TITLES[kind]}`, Author: "GNDSF" },
  });
  doc.registerFont("R", Buffer.from(PDF_FONT_REGULAR_B64, "base64"));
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
      ["ტრენერი", String(t.byRole.COACH)],
      ["მსაჯი", String(t.byRole.JUDGE)],
      ["სტუდია / კლუბი", String(t.studios)],
      ["რეგისტრაცია სესიებზე", String(t.regs)],
      ["ინდივიდ. დაჯავშნა", `${t.slotsBooked} / ${t.slotsTotal}`],
      ["ჯგუფების შევსება", t.fill === null ? "—" : `${t.fill}%`],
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
    h2("სესიები", "შევსება ადგილების მიხედვით");
    table(
      [
        { h: "სესია", w: 150 }, { h: "დრო", w: 95 }, { h: "ლექტორი", w: 85 },
        { h: "ათლ/ტრ/მს", w: 55, align: "center" }, { h: "მოლოდ.", w: 40, align: "center" }, { h: "ადგილები", w: 90, align: "right" },
      ],
      r.sessions.map((x) => [
        x.title,
        fmtDateTime(x.startsAt),
        dash(x.coach?.name),
        `${x.roleCount.ATHLETE}/${x.roleCount.COACH}/${x.roleCount.JUDGE}`,
        String(x.waitlist),
        { text: x.capacity ? `${x.taken} / ${x.capacity}` : `${x.taken}`, bar: x.fill ?? undefined },
      ]),
    );
    h2("სტუდიები / კლუბები", "ტოპ 15 მონაწილეთა რაოდენობით");
    table(
      [{ h: "სტუდია", w: 235 }, { h: "ადამიანი", w: 70, align: "center" }, { h: "ათლეტი", w: 70, align: "center" }, { h: "ტრენერი", w: 70, align: "center" }, { h: "მსაჯი", w: 70, align: "center" }],
      r.studios.slice(0, 15).map((x) => [x.name, { text: String(x.people.length), bold: true }, String(x.byRole.ATHLETE), String(x.byRole.COACH), String(x.byRole.JUDGE)]),
    );
    h2("ინდივიდუალური გაკვეთილები ლექტორების მიხედვით");
    table(
      [{ h: "ლექტორი", w: 235 }, { h: "სულ დრო", w: 90, align: "center" }, { h: "დაჯავშნილი", w: 90, align: "center" }, { h: "თავისუფალი", w: 100, align: "center" }],
      r.coachSlots.map((c) => [c.coach.name, String(c.total), String(c.booked), String(c.total - c.booked)]),
    );
    h2("რეგისტრაციის დინამიკა დღეების მიხედვით");
    table(
      [{ h: "დღე", w: 215 }, { h: "სესიებზე", w: 150, align: "right" }, { h: "ინდივიდუალური", w: 150, align: "right" }],
      r.timeline.map((x) => [fmtDay(new Date(`${x.day}T12:00:00+04:00`)), String(x.regs), String(x.slots)]),
    );
  }

  function participants() {
    const roles = opts.role ? [opts.role] : (["ATHLETE", "COACH", "JUDGE"] as SeminarParticipantRole[]);
    banner(`${s.title}`, `${PDF_TITLES.participants}${opts.role ? ` · ${ROLE_LABELS[opts.role]}` : ""} · ${sub}`);
    for (const role of roles) {
      const list = r.people.filter((p) => p.roles.has(role));
      h2(ROLE_LABELS[role], `${list.length} ადამიანი`);
      table(
        [{ h: "№", w: 28, align: "center" }, { h: "სახელი გვარი", w: 140 }, { h: "სტუდია / კლუბი", w: 120 }, { h: "ტელეფონი", w: 80 }, { h: "სესიები", w: 147 }],
        list.map((p, i) => [
          String(i + 1),
          { text: p.name, bold: true },
          dash(p.club),
          dash(p.phone),
          dash(
            p.regs.filter((x) => x.role === role && x.status !== "CANCELLED").map((x) => x.sessionTitle).join("; "),
          ),
        ]),
        { empty: "ჯერ არავინ" },
      );
    }
  }

  function studios() {
    banner(`${s.title}`, `${PDF_TITLES.studios} · ${sub}`);
    for (const st of r.studios) {
      ensure(70);
      h2(st.name, `${st.people.length} ადამიანი · ათლეტი ${st.byRole.ATHLETE} · ტრენერი ${st.byRole.COACH} · მსაჯი ${st.byRole.JUDGE}`);
      table(
        [{ h: "№", w: 28, align: "center" }, { h: "სახელი გვარი", w: 170 }, { h: "როლი", w: 105 }, { h: "ტელეფონი", w: 85 }, { h: "სესია / გაკვეთილი", w: 127, align: "center" }],
        st.people.map((p, i) => [
          String(i + 1),
          { text: p.name, bold: true },
          [...p.roles].map((x) => ROLE_LABELS[x]).join(", "),
          dash(p.phone),
          `${p.regs.filter((x) => x.status !== "CANCELLED").length} / ${p.slots.length}`,
        ]),
      );
    }
    if (r.studios.length === 0) doc.text("ჯერ არავინ დარეგისტრირებულა.", 40);
  }

  function sessionSheets() {
    const list = opts.sessionId ? r.sessions.filter((x) => x.id === opts.sessionId) : r.sessions;
    list.forEach((x, idx) => {
      if (idx > 0 || doc.y > 120) doc.addPage();
      banner(x.title, `${KIND_LABELS[x.kind]} · ${fmtDateTime(x.startsAt)}–${fmtTime(x.endsAt)}${x.room ? ` · ${x.room}` : ""}${x.coach ? ` · ${x.coach.name}` : ""}`);
      const active = x.regs.filter((q) => q.status !== "CANCELLED");
      doc.font("R").fontSize(9).fillColor(MUTED).text(`დადასტურებული/განხილვაში: ${x.taken}${x.capacity ? ` / ${x.capacity}` : ""} · მოლოდინში: ${x.waitlist}`, 40);
      doc.moveDown(0.5).fillColor(INK);
      table(
        [{ h: "№", w: 26, align: "center" }, { h: "სახელი გვარი", w: 130 }, { h: "სტუდია", w: 105 }, { h: "როლი", w: 55 }, { h: "ტელეფონი", w: 75 }, { h: "სტატუსი", w: 55 }, { h: "ხელმოწერა", w: 69 }],
        active.map((q, i) => [String(i + 1), { text: q.fullName, bold: true }, dash(q.clubName), ROLE_LABELS[q.role], dash(q.phone), REG_STATUS_LABELS[q.status], ""]),
        { empty: "რეგისტრირებული არ არის" },
      );
    });
    if (list.length === 0) {
      banner(PDF_TITLES.sessions);
      doc.text("სესიები არ არის.", 40);
    }
  }

  function slots() {
    banner(`${s.title}`, `${PDF_TITLES.slots} · ${sub}`);
    const days = [...new Set(s.slots.map((x) => dayKey(x.startsAt)))].sort();
    if (days.length === 0) doc.text("დროები ჯერ არ არის.", 40);
    for (const d of days) {
      const list = s.slots.filter((x) => dayKey(x.startsAt) === d);
      h2(fmtDay(new Date(`${d}T12:00:00+04:00`)), `${list.filter((x) => x.bookedAt).length} / ${list.length} დაჯავშნილი`);
      table(
        [{ h: "დრო", w: 70 }, { h: "ლექტორი", w: 110 }, { h: "დარბაზი", w: 60 }, { h: "დამჯავშნელი", w: 120 }, { h: "სტუდია", w: 85 }, { h: "ტელეფონი", w: 70 }],
        list.map((x) => [
          `${fmtTime(x.startsAt)}–${fmtTime(x.endsAt)}`,
          x.coach.name,
          dash(x.room),
          x.bookedAt ? { text: x.fullName ?? "—", bold: true } : { text: "თავისუფალია" },
          x.bookedAt ? dash(x.clubName) : "",
          x.bookedAt ? dash(x.phone) : "",
        ]),
      );
    }
    const extra = s.slots.filter((x) => x.bookedAt && (x.partnerName || x.discipline || x.note));
    if (extra.length) {
      h2("დამატებითი ინფორმაცია");
      table(
        [{ h: "დრო", w: 100 }, { h: "ვინ", w: 120 }, { h: "პარტნიორი", w: 110 }, { h: "მიმართულება / შენიშვნა", w: 185 }],
        extra.map((x) => [fmtDateTime(x.startsAt), dash(x.fullName), dash(x.partnerName), [x.discipline ? DISCIPLINE_GE[x.discipline] : "", x.note ?? ""].filter(Boolean).join(" · ") || "—"]),
      );
    }
  }

  switch (kind) {
    case "summary": summary(); break;
    case "participants": participants(); break;
    case "studios": studios(); break;
    case "sessions": sessionSheets(); break;
    case "slots": slots(); break;
    case "full":
      summary(); doc.addPage();
      participants(); doc.addPage();
      studios(); doc.addPage();
      sessionSheets(); doc.addPage();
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
