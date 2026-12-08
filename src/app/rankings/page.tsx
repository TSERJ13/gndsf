import { db } from "@/lib/db";
import { CATEGORIES, CATEGORY_LABELS, DISCIPLINE_LABELS } from "@/lib/labels";
import type { Discipline } from "@prisma/client";
import { getT } from "@/lib/i18n/server";
import { seasonStart, seasonYear } from "@/lib/season";
import { TEN_DANCE, TEN_DANCE_LABEL, tenDance } from "@/lib/tenDance";
import RankingBoard, { type RankRow } from "./RankingBoard";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ეროვნული რეიტინგი") };
}

type Search = { cat?: string; disc?: string; fmt?: string };

const DISCIPLINES: Discipline[] = ["LATIN", "STANDARD"];

// Only what the board shows — the rows are sent to the browser.
const person = { firstName: true, lastName: true, photoUrl: true, gender: true } as const;

async function load(): Promise<RankRow[]> {
  const entries = await db.rankingEntry.findMany({
    where: { computedAt: { gte: seasonStart() } },
    orderBy: [{ position: "asc" }],
    include: {
      athlete: { select: { ...person, clubMemberships: { where: { endDate: null }, select: { club: { select: { name: true } } } } } },
      partnership: {
        select: {
          photoUrl: true,
          leader: { select: person },
          follower: { select: person },
          club: { select: { name: true } },
          secondClub: { select: { name: true } },
        },
      },
    },
  });
  const rows: RankRow[] = entries.map((r) => {
    const base = { id: r.id, cat: r.ageCategory, disc: r.discipline, fmt: r.format, position: r.position, prev: r.prevPosition, points: r.totalPoints };
    const p = r.partnership;
    if (p) {
      return {
        ...base,
        href: `/couples/${r.partnershipId}`,
        club: [p.club?.name, p.secondClub?.name].filter(Boolean).join(" · "),
        couple: { photoUrl: p.photoUrl, leader: p.leader, follower: p.follower },
      };
    }
    const a = r.athlete;
    return {
      ...base,
      href: `/athletes/${r.athleteId}`,
      club: a?.clubMemberships[0]?.club.name ?? "",
      athlete: a ? { firstName: a.firstName, lastName: a.lastName, photoUrl: a.photoUrl, gender: a.gender } : undefined,
    };
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  // no movement arrow: the sum has no stored previous place
  const ten = tenDance(entries).map(({ entry, total, position }) => ({
    ...byId.get(entry.id)!,
    id: `ten-${entry.id}`,
    disc: TEN_DANCE,
    position,
    points: total,
    prev: undefined,
  }));
  return [...rows, ...ten];
}

export default async function RankingsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const t = await getT();
  const sp = await searchParams;

  let rows: RankRow[] = [];
  try {
    rows = await load();
  } catch (err) {
    console.error("RankingsPage DB error:", err);
  }

  const fmt = sp.fmt === "SOLO" ? "SOLO" : "COUPLE";
  const disc = sp.disc === TEN_DANCE && fmt === "COUPLE" ? TEN_DANCE : sp.disc === "STANDARD" ? "STANDARD" : "LATIN";
  // No "all ages": open on the oldest category that has a board.
  const withData = [...CATEGORIES].reverse().find((c) => rows.some((r) => r.cat === c && r.fmt === fmt && r.disc === disc));
  const cat = CATEGORIES.find((c) => c === sp.cat) ?? withData ?? "ADULT";

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-6 lg:pt-14">
      <h1 className="text-2xl font-bold text-neutral-900 lg:text-[34px]">{t("GNDSF ეროვნული რეიტინგი")}</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-neutral-500">
        {t("სეზონი")} {seasonYear()} · {t("1 იანვარი – 31 დეკემბერი")}
      </p>
      <RankingBoard
        rows={rows}
        initial={{ fmt, disc, cat }}
        formats={[{ key: "COUPLE", label: t("წყვილები") }, { key: "SOLO", label: t("სოლო") }]}
        disciplines={[...DISCIPLINES.map((d) => ({ key: d as string, label: DISCIPLINE_LABELS[d] })), { key: TEN_DANCE, label: TEN_DANCE_LABEL }]}
        categories={CATEGORIES.map((c) => ({ key: c, label: CATEGORY_LABELS[c] }))}
      />
    </div>
  );
}
