import { auth } from "@/auth";
import { seminarAccess } from "@/lib/seminars";
import { loadReport } from "@/lib/seminar-report";
import { buildSeminarPdf, type PdfKind } from "@/lib/pdf/seminar-pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const KINDS: PdfKind[] = ["summary", "participants", "studios", "sheet", "slots", "judges", "request", "full"];

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session?.user as { role: never } | undefined;
  const { id } = await params;
  if (!user || !(await seminarAccess(user as never, id))) return new Response("Forbidden", { status: 403 });

  const sp = new URL(req.url).searchParams;
  const kind = (sp.get("type") ?? "summary") as PdfKind;
  if (!KINDS.includes(kind)) return new Response("Bad type", { status: 400 });
  const roleParam = sp.get("role");
  const role = roleParam === "ATHLETE" || roleParam === "COACH" || roleParam === "SEMINAR_JUDGE" || roleParam === "JUDGE" ? roleParam : null;

  const report = await loadReport(id);
  if (!report) return new Response("Not found", { status: 404 });

  const requestId = kind === "request" ? sp.get("rid") : null;
  if (kind === "request" && !report.seminar.requests.some((q) => q.id === requestId)) return new Response("Not found", { status: 404 });
  const pdf = await buildSeminarPdf(report, kind, { role, requestId });
  const name = `gndsf-seminar-${kind}${role ? `-${role.toLowerCase()}` : ""}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `${sp.get("inline") ? "inline" : "attachment"}; filename="${name}"`,
      "cache-control": "no-store",
    },
  });
}
