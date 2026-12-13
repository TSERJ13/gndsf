import PDFDocument from "pdfkit";
import { PDF_FONT_BOLD_B64, PDF_FONT_REGULAR_B64 } from "./fonts";

// Shared A4 report building blocks (Georgian fonts embedded).
export const RED = "#7a1620";
export const INK = "#1b1b1b";
export const MUTED = "#6b6b6b";
const LINE = "#d9d9d9";
const ZEBRA = "#f6f3ef";
export const W = 515;

export type Cell = string | { text: string; bold?: boolean; color?: string };
export type Col = { h: string; w: number; align?: "left" | "center" | "right" };

export function createReport(title: string) {
  const regular = Buffer.from(PDF_FONT_REGULAR_B64, "base64");
  const doc = new PDFDocument({ font: regular as unknown as string, size: "A4", margin: 40, bufferPages: true, info: { Title: title, Author: "GNDSF" } });
  doc.registerFont("R", regular);
  doc.registerFont("B", Buffer.from(PDF_FONT_BOLD_B64, "base64"));
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));
  const bottom = () => doc.page.height - 52;
  const ensure = (h: number) => { if (doc.y + h > bottom()) doc.addPage(); };

  function banner(t: string, sub?: string) {
    const y = doc.y;
    doc.rect(40, y, W, sub ? 54 : 38).fill(RED);
    doc.fillColor("#fff").font("B").fontSize(15).text(t, 52, y + 10, { width: W - 24 });
    if (sub) doc.font("R").fontSize(9).fillColor("#f0d9db").text(sub, 52, y + 32, { width: W - 24 });
    doc.fillColor(INK);
    doc.y = y + (sub ? 54 : 38) + 14;
    doc.x = 40;
  }
  function h2(t: string, hint?: string, minSpace = 60) {
    ensure(minSpace);
    doc.moveDown(0.4);
    doc.font("B").fontSize(11.5).fillColor(RED).text(t, 40, doc.y, { width: W, continued: !!hint });
    if (hint) doc.font("R").fontSize(9).fillColor(MUTED).text(`   ${hint}`);
    doc.moveDown(0.3);
    doc.fillColor(INK).font("R").fontSize(9);
    doc.x = 40;
  }
  function kpis(items: [string, string][]) {
    const per = 4, gap = 8, bw = (W - gap * (per - 1)) / per;
    for (let i = 0; i < items.length; i += per) {
      ensure(50);
      const y = doc.y;
      items.slice(i, i + per).forEach(([label, value], j) => {
        const x = 40 + j * (bw + gap);
        doc.roundedRect(x, y, bw, 42, 5).lineWidth(0.8).fillAndStroke("#fbfaf8", LINE);
        doc.fillColor(RED).font("B").fontSize(16).text(value, x + 9, y + 6, { width: bw - 18, lineBreak: false });
        doc.fillColor(MUTED).font("R").fontSize(8).text(label, x + 9, y + 28, { width: bw - 18, lineBreak: false });
      });
      doc.y = y + 42 + gap;
    }
    doc.fillColor(INK).font("R").fontSize(9);
    doc.x = 40;
  }
  function table(cols: Col[], rows: Cell[][], empty = "მონაცემები არ არის") {
    const pad = 4;
    const head = () => {
      const y = doc.y;
      doc.rect(40, y, W, 20).fill("#2b2b2b");
      let x = 40;
      doc.fillColor("#fff").font("B").fontSize(8);
      for (const c of cols) { doc.text(c.h, x + pad, y + 6, { width: c.w - pad * 2, align: c.align ?? "left", lineBreak: false }); x += c.w; }
      doc.y = y + 20;
      doc.fillColor(INK).font("R").fontSize(9);
    };
    ensure(46);
    head();
    if (!rows.length) {
      doc.font("R").fontSize(9).fillColor(MUTED).text(empty, 40 + pad, doc.y + 6);
      doc.y += 22;
      doc.fillColor(INK);
      doc.x = 40;
      return;
    }
    rows.forEach((row, i) => {
      doc.font("R").fontSize(9);
      const h = Math.max(20, ...row.map((c, j) => doc.heightOfString(typeof c === "string" ? c : c.text, { width: cols[j].w - pad * 2 }) + 9));
      if (doc.y + h > bottom()) { doc.addPage(); head(); }
      const y = doc.y;
      if (i % 2 === 0) doc.rect(40, y, W, h).fill(ZEBRA);
      let x = 40;
      row.forEach((c, j) => {
        const cell = typeof c === "string" ? { text: c } : c;
        doc.font(cell.bold ? "B" : "R").fontSize(9).fillColor(cell.color ?? INK);
        doc.text(cell.text, x + pad, y + 5, { width: cols[j].w - pad * 2, align: cols[j].align ?? "left" });
        x += cols[j].w;
      });
      doc.moveTo(40, y + h).lineTo(40 + W, y + h).lineWidth(0.4).strokeColor(LINE).stroke();
      doc.y = y + h;
    });
    doc.moveDown(0.6);
    doc.fillColor(INK);
    doc.x = 40;
  }
  function note(t: string) {
    ensure(20);
    doc.font("R").fontSize(9).fillColor(MUTED).text(t, 40, doc.y, { width: W });
    doc.fillColor(INK);
    doc.moveDown(0.4);
  }
  function finish() {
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
  return { doc, banner, h2, kpis, table, note, ensure, finish };
}
