import ExcelJS from "exceljs";
import { auth } from "@/auth";
import { compAccess } from "@/lib/compAccess";
import { loadTournamentReport } from "@/lib/tournament-report";
import { buildTournamentPdf, type TournamentPdfKind } from "@/lib/pdf/tournament-pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const KINDS: TournamentPdfKind[] = ["startlist", "clubs", "summary", "schedule"];

// ?type=startlist|clubs|summary (PDF) or ?format=xlsx.
// Club managers get only their own club (registrations + amount due).
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session?.user as { role: string; clubId?: string | null } | undefined;
  const { id } = await params;
  const { id: compId } = await params;
  const admin = !!user && !!(await compAccess(user as never, compId));
  const club = user?.role === "CLUB_MANAGER" && user.clubId ? user.clubId : null;
  if (!admin && !club) return new Response("Forbidden", { status: 403 });

  const sp = new URL(req.url).searchParams;
  const r = await loadTournamentReport(id, admin ? sp.get("club") : club);
  if (!r) return new Response("Not found", { status: 404 });
  const slug = `gndsf-tournament-${r.comp.startDate.toISOString().slice(0, 10)}`;

  if (sp.get("format") === "xlsx") {
    const buf = await xlsx(r, !admin);
    return new Response(new Uint8Array(buf), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="${slug}.xlsx"`,
        "cache-control": "no-store",
      },
    });
  }

  const kind = (admin ? sp.get("type") ?? "startlist" : sp.get("type") === "schedule" ? "schedule" : "clubs") as TournamentPdfKind;
  if (!KINDS.includes(kind)) return new Response("Bad type", { status: 400 });
  const pdf = await buildTournamentPdf(r, kind, { singleClub: !admin || !!sp.get("club") });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `${sp.get("inline") ? "inline" : "attachment"}; filename="${slug}-${kind}.pdf"`,
      "cache-control": "no-store",
    },
  });
}

async function xlsx(r: NonNullable<Awaited<ReturnType<typeof loadTournamentReport>>>, clubOnly: boolean) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "GNDSF";
  wb.created = new Date();
  const sheet = (name: string, cols: { header: string; width: number }[], rows: (string | number | null)[][]) => {
    const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = cols.map((c) => ({ header: c.header, width: c.width }));
    rows.forEach((x) => ws.addRow(x));
    const head = ws.getRow(1);
    head.font = { bold: true, color: { argb: "FFFFFFFF" } };
    head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF9B1B0F" } };
    if (rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
    return ws;
  };
  const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

  sheet(
    "რეგისტრაციები",
    [
      { header: "კატ. №", width: 8 }, { header: "კატეგორია", width: 34 }, { header: "სასტ. №", width: 9 }, { header: "მონაწილე", width: 36 },
      { header: "GID", width: 16 }, { header: "დაბ. წელი", width: 12 }, { header: "კლუბი", width: 28 }, { header: `ფასი (${r.cur})`, width: 10 },
      { header: "კლუბს მოუტანა", width: 14 }, { header: "რეგისტრაციის დრო", width: 18 },
    ],
    r.rows.map((e) => [e.catNo, e.catName, e.start, e.name, e.gid, e.birth, e.club, e.fee, e.paid ? "კი" : "არა", e.createdAt.toISOString().slice(0, 16).replace("T", " ")]),
  );
  if (!clubOnly) {
    sheet(
      "კატეგორიები",
      [
        { header: "№", width: 6 }, { header: "ჯგუფი", width: 30 }, { header: "კატეგორია", width: 34 }, { header: "ფორმატი", width: 16 },
        { header: "დაბ. წლები", width: 16 }, { header: "ცეკვები", width: 24 }, { header: "დღე", width: 12 }, { header: "დრო", width: 8 },
        { header: "ფასი", width: 8 }, { header: "მონაწილე", width: 10 }, { header: "ჯამი", width: 10 },
      ],
      r.categories.map((c) => [c.number, c.group, c.name, c.formatLabel, c.years, c.dances, day(c.day), c.startTime ?? "", c.fee, c.entries.length, c.entries.reduce((s, e) => s + e.fee, 0)]),
    );
  }
  sheet(
    "კლუბები",
    [{ header: "კლუბი", width: 30 }, { header: "მონაწილე", width: 10 }, { header: "რეგისტრაცია", width: 12 }, { header: "ჯამი", width: 10 }, { header: "კლუბმა შეაგროვა", width: 16 }, { header: "ორგანიზატორმა მიიღო", width: 20 }, { header: "დარჩა", width: 10 }],
    r.clubs.map((c) => [c.name, c.people, c.entries.length, c.total, c.collected, c.received, c.due]),
  );
  sheet(
    "გადახდები",
    [{ header: "თარიღი", width: 12 }, { header: "კლუბი", width: 30 }, { header: "თანხა", width: 10 }, { header: "როგორ", width: 12 }, { header: "შენიშვნა", width: 30 }],
    r.payments.map((p) => [p.paidAt.toISOString().slice(0, 10), r.clubs.find((c) => c.key === (p.clubId ?? `g:${p.guestClub ?? ""}`))?.name ?? p.guestClub ?? "", p.amount, p.method === "TRANSFER" ? "გადარიცხვა" : "ნაღდი", p.note ?? ""]),
  );
  return Buffer.from(await wb.xlsx.writeBuffer());
}
