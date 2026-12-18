import { db } from "@/lib/db";
import { normalizeGePhone } from "@/lib/gosms";
import { clubName } from "@/lib/clubName";

export type SmsClub = { id: string; name: string; city: string; phone: string | null; athletes: number };
export type SmsAthlete = { id: string; name: string; firstName: string; clubId: string | null; phone: string | null; parent: boolean };

// Everyone the SMS manager can text, with numbers normalised to 9955XXXXXXXX
// (null = no usable Georgian mobile). Athletes fall back to the parent's phone.
export async function loadSmsDirectory(): Promise<{ clubs: SmsClub[]; athletes: SmsAthlete[] }> {
  const [clubs, athletes] = await Promise.all([
    db.club.findMany({
      where: { isActive: true },
      select: { id: true, name: true, nameEn: true, nameLang: true, city: true, phone: true, _count: { select: { memberships: { where: { endDate: null } } } } },
    }),
    db.athlete.findMany({
      where: { isActive: true, status: "APPROVED" },
      select: {
        id: true, firstName: true, lastName: true, phone: true, parentPhone: true,
        clubMemberships: { where: { endDate: null }, select: { clubId: true }, take: 1 },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
  ]);
  return {
    clubs: clubs
      .map((c) => ({ id: c.id, name: clubName(c), city: c.city, phone: c.phone ? normalizeGePhone(c.phone) : null, athletes: c._count.memberships }))
      .sort((a, b) => a.name.localeCompare(b.name, "ka")),
    athletes: athletes.map((a) => {
      const own = a.phone ? normalizeGePhone(a.phone) : null;
      const parent = !own && a.parentPhone ? normalizeGePhone(a.parentPhone) : null;
      return { id: a.id, name: `${a.firstName} ${a.lastName}`, firstName: a.firstName, clubId: a.clubMemberships[0]?.clubId ?? null, phone: own ?? parent, parent: !!parent };
    }),
  };
}
