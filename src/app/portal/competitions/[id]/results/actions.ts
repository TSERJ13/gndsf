"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireCompAccess } from "@/lib/compAccess";
import { parseTopturnier } from "@/lib/topturnierParse";
import { bestMatch } from "@/lib/nameMatch";
import { toLatin } from "@/lib/translit";
import { recomputeRankings } from "@/lib/rankings";
import { pushPassUpdates } from "@/lib/applePass";

// Published placings feed the leaderboards; a failed rebuild must not lose the saved results.
async function refreshRankings() {
  try {
    await recomputeRankings(db);
    revalidatePath("/rankings");
    await pushPassUpdates().catch((e) => console.error("wallet push", e));
  } catch (e) {
    console.error("recomputeRankings failed", e);
  }
}

const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();
const back = (id: string, catId: string, q = "") => `/portal/competitions/${id}/results?cat=${catId}${q}`;

async function categoryFor(catId: string) {
  const cat = await db.compCategory.findUniqueOrThrow({ where: { id: catId }, select: { id: true, competitionId: true } });
  await requireCompAccess(cat.competitionId);
  return cat;
}

// "3" → 3..3, "3-4" / "3.-4." → 3..4, "" → cleared
function parsePlace(v: string): { place: number | null; placeTo: number | null } {
  const m = v.replace(/\s|\./g, "").match(/^(\d+)(?:-(\d+))?$/);
  if (!m) return { place: null, placeTo: null };
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : null;
  return { place: a, placeTo: b && b > a ? b : null };
}

export async function saveCategoryResults(formData: FormData) {
  const cat = await categoryFor(str(formData.get("catId")));
  const regs = await db.compRegistration.findMany({ where: { categoryId: cat.id }, select: { id: true } });
  await db.$transaction(
    regs.map((r) => db.compRegistration.update({ where: { id: r.id }, data: parsePlace(str(formData.get(`place_${r.id}`))) })),
  );
  await refreshRankings();
  revalidatePath(`/competitions/${cat.competitionId}`);
  redirect(back(cat.competitionId, cat.id, "&ok=saved"));
}

// Paste from TopTurnier's results page: matched by start number first,
// then by name; unmatched rows are reported, nothing is guessed silently.
export async function importCategoryResults(formData: FormData) {
  const cat = await categoryFor(str(formData.get("catId")));
  const parsed = parseTopturnier(str(formData.get("text")));
  if (!parsed.participants.length) redirect(back(cat.competitionId, cat.id, "&error=parse"));
  const regs = await db.compRegistration.findMany({
    where: { categoryId: cat.id },
    include: { athlete: true, partner: true },
  });
  const label = (a: { firstName: string; lastName: string; firstNameEn: string | null; lastNameEn: string | null } | null) =>
    a ? [`${a.firstName} ${a.lastName}`, `${a.firstNameEn ?? toLatin(a.firstName)} ${a.lastNameEn ?? toLatin(a.lastName)}`] : [];
  const candidates = regs.map((r) => {
    const A = label(r.athlete), P = label(r.partner);
    const labels = r.guestName ? [r.guestName] : P.length ? A.flatMap((x) => P.map((y) => `${x} ${y}`)) : A;
    return { entryId: r.id, labels };
  });
  const used = new Set<string>();
  let matched = 0;
  const updates = [];
  for (const p of parsed.participants) {
    let reg = regs.find((r) => r.startNumber === p.startNumber && !used.has(r.id));
    if (!reg) {
      const m = bestMatch(p.name, candidates.filter((c) => !used.has(c.entryId)), 0.5);
      reg = m ? regs.find((r) => r.id === m.entryId) : undefined;
    }
    if (!reg) continue;
    used.add(reg.id);
    matched++;
    updates.push(db.compRegistration.update({
      where: { id: reg.id },
      data: { place: p.placement, placeTo: p.placementTie ? p.placementTie[1] : null, round: p.roundLabel || null },
    }));
  }
  if (updates.length) await db.$transaction(updates);
  await refreshRankings();
  revalidatePath(`/competitions/${cat.competitionId}`);
  redirect(back(cat.competitionId, cat.id, `&ok=import&m=${matched}&n=${parsed.participants.length}`));
}

export async function togglePublished(formData: FormData) {
  const cat = await categoryFor(str(formData.get("catId")));
  const c = await db.compCategory.findUniqueOrThrow({ where: { id: cat.id }, select: { resultsPublished: true } });
  await db.compCategory.update({ where: { id: cat.id }, data: { resultsPublished: !c.resultsPublished } });
  await refreshRankings();
  revalidatePath(`/competitions/${cat.competitionId}`);
  redirect(back(cat.competitionId, cat.id, "&ok=pub"));
}

export async function toggleRated(formData: FormData) {
  const cat = await categoryFor(str(formData.get("catId")));
  const c = await db.compCategory.findUniqueOrThrow({ where: { id: cat.id }, select: { rated: true } });
  await db.compCategory.update({ where: { id: cat.id }, data: { rated: !c.rated } });
  await refreshRankings();
  revalidatePath(`/competitions/${cat.competitionId}`);
  redirect(back(cat.competitionId, cat.id, "&ok=rated"));
}

export async function recalcRating(formData: FormData) {
  const compId = str(formData.get("compId"));
  await requireCompAccess(compId);
  await refreshRankings();
  revalidatePath(`/competitions/${compId}`);
  redirect(`/portal/competitions/${compId}/results?ok=recalc`);
}
