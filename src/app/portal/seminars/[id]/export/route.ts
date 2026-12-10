import { currencySymbol, fmtAmounts } from "@/lib/currency";
import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { loadReport } from "@/lib/seminar-report";
import { ROLE_LABELS, REG_STATUS_LABELS, REQUEST_STATUS_LABELS, csvEscape, examLabel, fmtDateTime, seminarAccess } from "@/lib/seminars";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// ?format=xlsx → multi-sheet Excel workbook; default → CSV (UTF-8 with BOM so Excel shows Georgian correctly)
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session?.user as { id: string; role: never } | undefined;
  const { id } = await params;
  if (!user || !(await seminarAccess(user as never, id))) return new Response("Forbidden", { status: 403 });

  if (new URL(req.url).searchParams.get("format") === "xlsx") return xlsx(id);

  const regs = await db.seminarRegistration.findMany({
    where: { seminarId: id },
    include: { athlete: true },
    orderBy: [{ role: "asc" }, { fullName: "asc" }],
  });
  const rows = [
    ["როლი", "სახელი გვარი", "GID", "კლუბი", "ტელეფონი", "გამოცდა", "სტატუსი", "რეგისტრაციის დრო", "შენიშვნა"],
    ...regs.map((r) => [
      [r.role, ...(r.extraRoles ?? [])].map((x) => ROLE_LABELS[x]).join(" + "),
      r.fullName,
      r.athlete?.gid ?? "",
      r.clubName ?? "",
      r.phone ?? "",
      r.examCategory ? examLabel(r.examCategory) : "",
      REG_STATUS_LABELS[r.status],
      fmtDateTime(r.createdAt),
      r.note ?? "",
    ]),
  ];
  const csv = "﻿" + rows.map((r) => r.map(csvEscape).join(",")).join("\n");
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="seminar-registrations.csv"`,
    },
  });
}

async function xlsx(id: string) {
  const report = await loadReport(id);
  if (!report) return new Response("Not found", { status: 404 });
  const s = report.seminar;
  const regs = await db.seminarRegistration.findMany({
    where: { seminarId: id },
    include: { athlete: true },
    orderBy: [{ role: "asc" }, { fullName: "asc" }],
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = "GNDSF";
  wb.created = new Date();

  function sheet(name: string, cols: { header: string; width: number }[], rows: (string | number)[][]) {
    const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = cols.map((c) => ({ header: c.header, width: c.width }));
    rows.forEach((r) => ws.addRow(r));
    const head = ws.getRow(1);
    head.font = { bold: true, color: { argb: "FFFFFFFF" } };
    head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF9B1B0F" } };
    head.alignment = { vertical: "middle" };
    if (rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
    return ws;
  }

  const t = report.totals;
  sheet("შეჯამება", [{ header: "მაჩვენებელი", width: 34 }, { header: "მნიშვნელობა", width: 18 }], [
    ["სემინარი", s.title],
    ["უნიკალური მონაწილე", t.people],
    ["ათლეტი", t.byRole.ATHLETE],
    ["მწვრთნელი", t.byRole.COACH],
    ["მსაჯი", t.byRole.JUDGE],
    ["სტუდია / კლუბი", t.studios],
    ["რეგისტრაცია სულ", t.regs],
    ["გამოცდა — 3 კატეგორია", t.examByCategory[3]],
    ["გამოცდა — 2 კატეგორია", t.examByCategory[2]],
    ["გამოცდა — 1 კატეგორია", t.examByCategory[1]],
    ["ინდივიდუალური მოთხოვნა", t.requests],
  ]);

  sheet(
    "მონაწილეები",
    [
      { header: "როლი", width: 12 }, { header: "სახელი გვარი", width: 30 }, { header: "GID", width: 12 },
      { header: "კლუბი / სტუდია", width: 28 }, { header: "ტელეფონი", width: 16 }, { header: "გამოცდა", width: 14 },
      { header: "სტატუსი", width: 14 }, { header: "რეგისტრაციის დრო", width: 20 }, { header: "შენიშვნა", width: 30 },
    ],
    regs.filter((r) => r.role !== "JUDGE").map((r) => [
      [r.role, ...(r.extraRoles ?? [])].map((x) => ROLE_LABELS[x]).join(" + "), r.fullName, r.athlete?.gid ?? "", r.clubName ?? "", r.phone ?? "",
      r.examCategory ? examLabel(r.examCategory) : "", REG_STATUS_LABELS[r.status], fmtDateTime(r.createdAt), r.note ?? "",
    ]),
  );

  sheet(
    "სტუდიების მიხედვით",
    [
      { header: "სტუდია / კლუბი", width: 30 }, { header: "სახელი გვარი", width: 30 }, { header: "როლი", width: 22 },
      { header: "ტელეფონი", width: 16 }, { header: "გამოცდა", width: 14 }, { header: "ინდივიდუალური", width: 16 }, { header: "თანხა", width: 16 },
    ],
    report.studios.flatMap((st) =>
      st.people.map((p) => [
        st.name, p.name, [...p.roles].map((x) => ROLE_LABELS[x]).join(", "), p.phone ?? "",
        p.exam ? examLabel(p.exam) : "", p.requests ? "კი" : "", fmtAmounts(p.amounts),
      ]),
    ),
  );

  sheet(
    "ფინანსები",
    [{ header: "მიმართულება", width: 32 }, { header: "რაოდენობა", width: 12 }, { header: "ვალუტა", width: 10 }, { header: "ფასი", width: 12 }, { header: "ჯამი", width: 14 }, { header: "დადასტურებული", width: 18 }],
    [
      ...report.finance.items.map((x) => [x.label, x.count, currencySymbol(x.currency), x.unit, x.amount, x.paid]),
      ...report.finance.byCurrency.map((b) => ["სულ", "", currencySymbol(b.currency), "", b.total, b.paid]),
      [],
      ...[...report.studios].sort((a, b) => b.amount - a.amount).map((st) => [`სტუდია: ${st.name}`, st.people.length, "", "", fmtAmounts(st.amounts), ""]),
    ],
  );

  sheet(
    "სამსაჯო გამოცდა",
    [{ header: "სახელი გვარი", width: 30 }, { header: "ტელეფონი", width: 16 }, { header: "გამოცდა", width: 14 }, { header: "სტატუსი", width: 14 }],
    regs.filter((r) => r.role === "JUDGE").sort((a, b) => (b.examCategory ?? 0) - (a.examCategory ?? 0) || a.fullName.localeCompare(b.fullName, "ka")).map((r) => [
      r.fullName, r.phone ?? "", r.examCategory ? examLabel(r.examCategory) : "", REG_STATUS_LABELS[r.status],
    ]),
  );

  sheet(
    "ინდივიდუალური მოთხოვნები",
    [
      { header: "სახელი გვარი", width: 30 }, { header: "მეწყვილე", width: 26 }, { header: "სტუდია", width: 26 }, { header: "ტელეფონი", width: 16 },
      { header: "ელფოსტა", width: 28 }, { header: "სტატუსი", width: 16 }, { header: "ლექტორი", width: 24 },
      { header: "დრო", width: 22 }, { header: "შენიშვნა", width: 30 }, { header: "მოთხოვნის დრო", width: 20 },
    ],
    s.requests.map((q) => [
      q.fullName ?? "", q.partnerName ?? "", q.clubName ?? "", q.contactPhone ?? "", q.email ?? "", REQUEST_STATUS_LABELS[q.status],
      q.coach?.name ?? "", q.scheduledStart ? fmtDateTime(q.scheduledStart) : "", q.adminNote ?? "", fmtDateTime(q.createdAt),
    ]),
  );

  const buf = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="gndsf-seminar-${s.slug}.xlsx"`,
      "cache-control": "no-store",
    },
  });
}
