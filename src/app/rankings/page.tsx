import { db } from "@/lib/db";
import { clubName } from "@/lib/clubName";
import { CATEGORIES, CATEGORY_LABELS, DISCIPLINE_LABELS } from "@/lib/labels";
import type { Discipline } from "@prisma/client";
import { getT } from "@/lib/i18n/server";
import { seasonStart, seasonYear } from "@/lib/season";
import RankingBoard, { type RankRow } from "./RankingBoard";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ეროვნული რეიტინგი"), description: t("სპორტული ცეკვების ეროვნული რეიტინგი ასაკობრივი კატეგორიებისა და დისციპლინების მიხედვით: სტანდარტი და ლათინო.") };
}

type Search = { cat?: string; disc?: string; fmt?: string };

const DISCIPLINES: Discipline[] = ["LATIN", "STANDARD", "TEN_DANCE"];

// Only what the board shows — the rows are sent to the browser.
const person = { firstName: true, lastName: true, photoUrl: true, gender: true } as const;

async function load(): Promise<RankRow[]> {
  const entries = await db.rankingEntry.findMany({
    where: { computedAt: { gte: seasonStart() } },
    orderBy: [{ position: "asc" }],
    include: {
      athlete: { select: { ...person, clubMemberships: { where: { endDate: null }, select: { club: { select: { name: true, nameEn: true, nameLang: true } } } } } },
      partnership: {
        select: {
          photoUrl: true,
          leader: { select: person },
          follower: { select: person },
          club: { select: { name: true, nameEn: true, nameLang: true } },
          secondClub: { select: { name: true, nameEn: true, nameLang: true } },
        },
      },
    },
  });
  return entries.map((r) => {
    const base = { id: r.id, cat: r.ageCategory, disc: r.discipline, fmt: r.format, position: r.position, prev: r.prevPosition, points: r.totalPoints };
    const p = r.partnership;
    if (p) {
      return {
        ...base,
        href: `/couples/${r.partnershipId}`,
        club: [clubName(p.club), clubName(p.secondClub)].filter(Boolean).join(" · "),
        couple: { photoUrl: p.photoUrl, leader: p.leader, follower: p.follower },
      };
    }
    const a = r.athlete;
    return {
      ...base,
      href: `/athletes/${r.athleteId}`,
      club: clubName(a?.clubMemberships[0]?.club),
      athlete: a ? { firstName: a.firstName, lastName: a.lastName, photoUrl: a.photoUrl, gender: a.gender } : undefined,
    };
  });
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
  const disc = sp.disc === "STANDARD" || sp.disc === "TEN_DANCE" ? sp.disc : "LATIN";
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
        disciplines={DISCIPLINES.map((d) => ({ key: d, label: d === "TEN_DANCE" ? "St + La" : DISCIPLINE_LABELS[d] }))}
        categories={CATEGORIES.map((c) => ({ key: c, label: CATEGORY_LABELS[c] }))}
      />
    </div>
  );
}
