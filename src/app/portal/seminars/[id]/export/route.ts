import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { auth } from "@/auth";
import { ROLE_LABELS, REG_STATUS_LABELS, csvEscape, fmtDateTime } from "@/lib/seminars";

export const dynamic = "force-dynamic";

// CSV (UTF-8 with BOM so Excel shows Georgian correctly)
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session?.user as { role: never } | undefined;
  if (!user || !can(user, "SEMINAR_MANAGE")) return new Response("Forbidden", { status: 403 });
  const { id } = await params;
  const regs = await db.seminarRegistration.findMany({
    where: { seminarId: id },
    include: { athlete: true },
    orderBy: [{ role: "asc" }, { fullName: "asc" }],
  });
  const rows = [
    ["როლი", "სახელი გვარი", "GID", "კლუბი", "ტელეფონი", "სტატუსი", "რეგისტრაციის დრო", "შენიშვნა"],
    ...regs.map((r) => [
      ROLE_LABELS[r.role],
      r.fullName,
      r.athlete?.gid ?? "",
      r.clubName ?? "",
      r.phone ?? "",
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
