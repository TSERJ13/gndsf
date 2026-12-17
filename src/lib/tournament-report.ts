import { db } from "@/lib/db";
import { entryName, yearsLabel, FORMAT_LABEL, GENDER_LABEL, currencySign, collectedOf } from "@/lib/tournament";
import { clubName as clubDisplay } from "@/lib/clubName";

export async function loadTournamentReport(id: string, clubId?: string | null) {
  const comp = await db.competition.findUnique({
    where: { id },
    include: { categories: { orderBy: [{ number: "asc" }, { createdAt: "asc" }] } },
  });
  if (!comp) return null;
  const regs = await db.compRegistration.findMany({
    where: { competitionId: id, ...(clubId ? { clubId } : {}) },
    include: { athlete: true, partner: true, club: true, category: true },
    orderBy: [{ category: { number: "asc" } }, { startNumber: "asc" }, { createdAt: "asc" }],
  });
  const payments = await db.compPayment.findMany({
    where: { competitionId: id, ...(clubId ? { clubId } : {}) },
    orderBy: { paidAt: "asc" },
  });
  const year = comp.startDate.getUTCFullYear();
  const cur = currencySign(comp.currency);

  const rows = regs.map((r) => ({
    id: r.id,
    categoryId: r.categoryId,
    catNo: r.category.number,
    catName: r.category.name,
    start: r.startNumber,
    name: entryName(r),
    gid: [r.athlete?.gid, r.partner?.gid].filter(Boolean).join(" / "),
    birth: [r.athlete?.birthDate.getUTCFullYear(), r.partner?.birthDate.getUTCFullYear()].filter(Boolean).join(" / ") || (r.guestBirthYear ? String(r.guestBirthYear) : ""),
    clubKey: r.clubId ?? `g:${r.guestClub ?? ""}`,
    club: clubDisplay(r.club) ?? (r.guestClub ? `${r.guestClub} (სტუმარი)` : "სტუმარი"),
    fee: r.fee ?? 0,
    paid: r.partnerId ? r.paid && r.partnerPaid : r.paid,
    collected: collectedOf(r),
    createdAt: r.createdAt,
  }));

  const categories = comp.categories.map((c) => ({
    ...c,
    years: yearsLabel(c.minAge, c.maxAge, year),
    formatLabel: FORMAT_LABEL[c.format] + (c.gender ? ` · ${GENDER_LABEL[c.gender]}` : ""),
    entries: rows.filter((r) => r.categoryId === c.id),
  }));

  const clubs = [...new Set(rows.map((r) => r.clubKey))]
    .map((k) => {
      const list = rows.filter((r) => r.clubKey === k);
      return {
        key: k,
        name: list[0].club,
        entries: list,
        people: new Set(list.map((r) => r.name)).size,
        total: list.reduce((s, r) => s + r.fee, 0),
        // brought to the club by athletes
        collected: list.reduce((s, r) => s + r.collected, 0),
        // handed over to the organizer
        received: payments.filter((p) => (p.clubId ?? `g:${p.guestClub ?? ""}`) === k).reduce((s, p) => s + p.amount, 0),
      };
    })
    .map((c) => ({ ...c, due: c.total - c.received }))
    .sort((a, b) => a.name.localeCompare(b.name, "ka"));

  const total = rows.reduce((s, r) => s + r.fee, 0);
  const collected = rows.reduce((s, r) => s + r.collected, 0);
  const received = payments.reduce((s, p) => s + p.amount, 0);
  return { comp, year, cur, rows, categories, clubs, payments, total, collected, received, people: new Set(rows.map((r) => r.name)).size };
}

export type TournamentReport = NonNullable<Awaited<ReturnType<typeof loadTournamentReport>>>;
