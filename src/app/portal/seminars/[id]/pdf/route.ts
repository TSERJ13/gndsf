import { auth } from "@/auth";
import { can } from "@/lib/rbac";
import { loadReport } from "@/lib/seminar-report";
import { buildSeminarPdf, type PdfKind } from "@/lib/pdf/seminar-pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const KINDS: PdfKind[] = ["summary", "participants", "studios", "sessions", "slots", "full"];

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session?.user as { role: never } | undefined;
  if (!user || !can(user, "SEMINAR_MANAGE")) return new Response("Forbidden", { status: 403 });

  const { id } = await params;
  const sp = new URL(req.url).searchParams;
  const kind = (sp.get("type") ?? "summary") as PdfKind;
  if (!KINDS.includes(kind)) return new Response("Bad type", { status: 400 });
  const roleParam = sp.get("role");
  const role = roleParam === "ATHLETE" || roleParam === "COACH" || roleParam === "JUDGE" ? roleParam : null;

  const report = await loadReport(id);
  if (!report) return new Response("Not found", { status: 404 });

  const pdf = await buildSeminarPdf(report, kind, { role, sessionId: sp.get("session") });
  const name = `gndsf-seminar-${kind}${role ? `-${role.toLowerCase()}` : ""}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `${sp.get("inline") ? "inline" : "attachment"}; filename="${name}"`,
      "cache-control": "no-store",
    },
  });
}
