import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { auth } from "@/auth";
import { KIND_LABELS, ROLE_LABELS, REG_STATUS_LABELS, csvEscape, fmtDateTime } from "@/lib/seminars";

export const dynamic = "force-dynamic";

// CSV (UTF-8 with BOM so Excel shows Georgian correctly)
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const user = session?.user as { role: never } | undefined;
  if (!user || !can(user, "SEMINAR_MANAGE")) return new Response("Forbidden", { status: 403 });
  const { id } = await params;
  const regs = await db.seminarRegistration.findMany({
    where: { seminarId: id },
    include: { session: true, athlete: true },
    orderBy: [{ session: { startsAt: "asc" } }, { fullName: "asc" }],
  });
  const rows = [
    ["სესია", "ტიპი", "დრო", "როლი", "სახელი გვარი", "GID", "კლუბი", "ელფოსტა", "ტელეფონი", "სტატუსი", "შენიშვნა"],
    ...regs.map((r) => [
      r.session.title,
      KIND_LABELS[r.session.kind],
      fmtDateTime(r.session.startsAt),
      ROLE_LABELS[r.role],
      r.fullName,
      r.athlete?.gid ?? "",
      r.clubName ?? "",
      r.email ?? "",
      r.phone ?? "",
      REG_STATUS_LABELS[r.status],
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
