"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireCap } from "@/lib/rbac";
import { categoryFor } from "@/lib/labels";
import { commitEventResults } from "@/lib/results";
import { recomputeRankings } from "@/lib/rankings";
import { pushPassUpdates } from "@/lib/applePass";

// Tournament placings count only while their competition is published.
async function refreshRankings() {
  try {
    await recomputeRankings(db);
    revalidatePath("/rankings");
    await pushPassUpdates().catch((e) => console.error("wallet push", e));
  } catch (e) {
    console.error("recomputeRankings failed", e);
  }
}
import { parseTopturnier, type TopturnierParticipant } from "@/lib/topturnierParse";
import { bestMatch, type MatchCandidate } from "@/lib/nameMatch";
import type { AgeCategory, Discipline, Format, CoupleCategory } from "@prisma/client";

export async function addEvent(formData: FormData) {
  await requireCap("COMPETITION_RESULT_MANAGE");
  const competitionId = String(formData.get("competitionId"));
  const ageCategory = String(formData.get("ageCategory")) as AgeCategory;
  const discipline = String(formData.get("discipline")) as Discipline;
  const format = String(formData.get("format")) as Format;
  // No dancer classes (WDSF has none). The only extra marker is the
  // 6-dance programme for couples, which uses its own points column;
  // every other event is scored by its age category (src/lib/points.ts).
  // 10 dance exists for couples only.
  // 10 dance counts for the rating for Adult couples only
  if (discipline === "TEN_DANCE" && (format !== "COUPLE" || ageCategory !== "ADULT")) redirect(`/portal/competitions/${competitionId}?error=tendance`);
  const sixDance = format === "COUPLE" && discipline !== "TEN_DANCE" && formData.get("sixDance") === "on";
  const coupleCategory = (sixDance ? "SIX_DANCE" : null) as CoupleCategory | null;

  await db.compEvent.upsert({
    where: {
      CompEventScoring: {
        competitionId, ageCategory, discipline, format,
        danceClass: null as any,
        coupleCategory: coupleCategory as any,
      },
    },
    create: { competitionId, ageCategory, discipline, format, danceClass: null, coupleCategory },
    update: {},
  });
  revalidatePath(`/portal/competitions/${competitionId}`);
  redirect(`/portal/competitions/${competitionId}`);
}

// Registration snapshots BOTH the age category and the club — as of today.
// This is what keeps history truthful after future transfers/splits.
export async function addEntry(formData: FormData) {
  await requireCap("COMPETITION_RESULT_MANAGE");
  const eventId = String(formData.get("eventId"));
  const participant = String(formData.get("participant") ?? ""); // "P:<id>" | "A:<id>"

  const event = await db.compEvent.findUniqueOrThrow({
    where: { id: eventId },
    select: { competitionId: true, format: true },
  });
  const back = `/portal/competitions/${event.competitionId}`;
  if (!participant.includes(":")) redirect(`${back}?error=pick`);
  const [kind, id] = participant.split(":");

  if (kind === "P") {
    const p = await db.partnership.findUniqueOrThrow({
      where: { id },
      include: { leader: true, follower: true },
    });
    // category: the OLDER partner decides (WDSF rule)
    const cat = categoryFor(
      new Date(Math.min(+p.leader.birthDate, +p.follower.birthDate)),
    );
    // The couple represents the club chosen when it was formed.
    const leaderClub = p.clubId
      ? null
      : await db.clubMembership.findFirst({ where: { athleteId: p.leaderId, endDate: null } });
    await db.entry.create({
      data: {
        eventId,
        partnershipId: p.id,
        ageCategorySnapshot: cat,
        clubIdSnapshot: p.clubId ?? leaderClub?.clubId ?? null,
      },
    });
  } else {
    const a = await db.athlete.findUniqueOrThrow({ where: { id } });
    if (a.status !== "APPROVED") redirect(`${back}?error=pick`);
    if (event.format === "SOLO" && a.gender !== "FEMALE") {
      redirect(`${back}?error=scoring&detail=${encodeURIComponent("სოლო ფორმატში რეგისტრაცია შეუძლიათ მხოლოდ გოგონებს (FEMALE). ვაჟების სოლო აკრძალულია ფედერაციის წესებით.")}`);
    }
    const club = await db.clubMembership.findFirst({
      where: { athleteId: a.id, endDate: null },
    });
    await db.entry.create({
      data: {
        eventId,
        athleteId: a.id,
        ageCategorySnapshot: categoryFor(a.birthDate),
        clubIdSnapshot: club?.clubId ?? null,
      },
    });
  }
  revalidatePath(back);
  redirect(back);
}

export async function commitResults(formData: FormData) {
  const user = await requireCap("COMPETITION_RESULT_MANAGE");
  const eventId = String(formData.get("eventId"));
  const event = await db.compEvent.findUniqueOrThrow({
    where: { id: eventId },
    select: { competitionId: true, entries: { select: { id: true } } },
  });

  const placements: { entryId: string; placement: number; roundsReached?: number }[] = [];
  for (const e of event.entries) {
    const raw = formData.get(`placement_${e.id}`);
    const n = Number(raw);
    if (!raw || !Number.isInteger(n) || n < 1) continue;
    const rawRounds = formData.get(`roundsReached_${e.id}`);
    const r = Number(rawRounds);
    placements.push({
      entryId: e.id,
      placement: n,
      roundsReached: rawRounds && Number.isInteger(r) && r >= 1 ? r : undefined,
    });
  }

  try {
    await commitEventResults(eventId, placements, user.id);
  } catch (err) {
    // getSoloScore/getCoupleScore throw a descriptive message when the
    // event is missing its class/category, or the place/class/field-size
    // combination isn't in the federation's confirmed points table —
    // surface that to the admin instead of a raw 500.
    const detail = err instanceof Error ? err.message : "უცნობი შეცდომა ქულების დათვლისას.";
    redirect(
      `/portal/competitions/${event.competitionId}?error=scoring&detail=${encodeURIComponent(detail)}`,
    );
  }

  // public pages read live data (force-dynamic), admin path revalidated
  revalidatePath(`/portal/competitions/${event.competitionId}`);
  redirect(`/portal/competitions/${event.competitionId}?ok=committed`);
}

export async function publishCompetition(formData: FormData) {
  const user = await requireCap("COMPETITION_RESULT_MANAGE");
  const id = String(formData.get("id"));
  const comp = await db.competition.update({
    where: { id },
    data: { isPublished: true },
  });
  await db.auditLog.create({
    data: {
      userId: user.id,
      action: "COMPETITION_PUBLISH",
      entity: "Competition",
      entityId: id,
      detail: comp.name,
    },
  });
  await refreshRankings();
  revalidatePath(`/portal/competitions/${id}`);
  redirect(`/portal/competitions/${id}`);
}

// ── TopTurnier results import ──
// Called directly from the client component (not a <form action>), so
// these return data / throw instead of redirecting.

export interface TopturnierPreviewRow extends TopturnierParticipant {
  suggestedEntryId: string | null;
  suggestedLabel: string | null;
  matchScore: number;
}

export interface TopturnierEntryOption {
  entryId: string;
  label: string;
}

function entryDisplayLabel(e: {
  athlete: { firstName: string; lastName: string } | null;
  partnership: { leader: { firstName: string; lastName: string }; follower: { firstName: string; lastName: string } } | null;
}): string {
  if (e.athlete) return `${e.athlete.firstName} ${e.athlete.lastName}`;
  if (e.partnership) return `${e.partnership.leader.firstName} ${e.partnership.leader.lastName} · ${e.partnership.follower.firstName} ${e.partnership.follower.lastName}`;
  return "—";
}

function entryMatchLabels(e: {
  athlete: { firstName: string; lastName: string } | null;
  partnership: { leader: { firstName: string; lastName: string }; follower: { firstName: string; lastName: string } } | null;
}): string[] {
  if (e.athlete) return [`${e.athlete.firstName} ${e.athlete.lastName}`, `${e.athlete.lastName} ${e.athlete.firstName}`];
  if (e.partnership) {
    const { leader: l, follower: f } = e.partnership;
    return [
      `${l.firstName} ${l.lastName} ${f.firstName} ${f.lastName}`,
      `${l.lastName} ${f.lastName}`,
      `${f.firstName} ${f.lastName} ${l.firstName} ${l.lastName}`,
    ];
  }
  return [];
}

export async function previewTopturnierImport(eventId: string, rawText: string) {
  await requireCap("COMPETITION_RESULT_MANAGE");
  const event = await db.compEvent.findUniqueOrThrow({
    where: { id: eventId },
    include: {
      entries: {
        include: {
          athlete: true,
          partnership: { include: { leader: true, follower: true } },
        },
      },
    },
  });

  const candidates: MatchCandidate[] = event.entries.map((e) => ({
    entryId: e.id,
    labels: entryMatchLabels(e),
  }));
  const entryOptions: TopturnierEntryOption[] = event.entries.map((e) => ({
    entryId: e.id,
    label: entryDisplayLabel(e),
  }));

  const parsed = parseTopturnier(rawText);
  const rows: TopturnierPreviewRow[] = parsed.participants.map((p) => {
    const match = bestMatch(p.name, candidates);
    return {
      ...p,
      suggestedEntryId: match?.entryId ?? null,
      suggestedLabel: match?.label ?? null,
      matchScore: match?.score ?? 0,
    };
  });

  return { rows, entryOptions, warnings: parsed.warnings, source: parsed.source };
}

export async function commitTopturnierImport(
  eventId: string,
  rows: { entryId: string; placement: number; roundsReached: number }[],
) {
  const user = await requireCap("COMPETITION_RESULT_MANAGE");
  const event = await db.compEvent.findUniqueOrThrow({
    where: { id: eventId },
    select: { competitionId: true },
  });
  await commitEventResults(eventId, rows, user.id);
  await db.auditLog.create({
    data: {
      userId: user.id,
      action: "RESULT_IMPORT_TOPTURNIER",
      entity: "CompEvent",
      entityId: eventId,
      detail: `${rows.length} მონაწილის შედეგი შემოტანილია TopTurnier ექსპორტიდან`,
    },
  });
  revalidatePath(`/portal/competitions/${event.competitionId}`);
  return { ok: true, count: rows.length };
}

// ── Edit / unpublish / delete ──

export async function updateCompetition(formData: FormData) {
  const user = await requireCap("COMPETITION_RESULT_MANAGE");
  const id = String(formData.get("id"));
  const name = String(formData.get("name") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const startDate = String(formData.get("startDate") ?? "");
  const endDate = String(formData.get("endDate") ?? "");
  const type = String(formData.get("type") ?? "NATIONAL") as "NATIONAL" | "REGIONAL" | "INTERNATIONAL";
  if (!name || !city || !startDate) redirect(`/portal/competitions/${id}?error=fields`);
  const { TYPE_COEFFICIENTS } = await import("@/lib/points");
  await db.competition.update({
    where: { id },
    data: {
      name,
      nameEn: String(formData.get("nameEn") ?? "").trim() || null,
      city,
      venue: String(formData.get("venue") ?? "").trim() || null,
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : null,
      type,
      pointsCoefficient: TYPE_COEFFICIENTS[type] ?? 1.0,
    },
  });
  await db.auditLog.create({ data: { userId: user.id, action: "COMPETITION_UPDATE", entity: "Competition", entityId: id, detail: name } });
  revalidatePath(`/portal/competitions/${id}`);
  revalidatePath("/portal/competitions");
  redirect(`/portal/competitions/${id}?ok=updated`);
}

export async function unpublishCompetition(formData: FormData) {
  const user = await requireCap("COMPETITION_RESULT_MANAGE");
  const id = String(formData.get("id"));
  const comp = await db.competition.update({ where: { id }, data: { isPublished: false } });
  await db.auditLog.create({ data: { userId: user.id, action: "COMPETITION_UNPUBLISH", entity: "Competition", entityId: id, detail: comp.name } });
  await refreshRankings();
  revalidatePath(`/portal/competitions/${id}`);
  redirect(`/portal/competitions/${id}?ok=unpublished`);
}

// Only while nobody has competed yet: results feed the national ranking and must not vanish.
export async function deleteCompetition(formData: FormData) {
  const user = await requireCap("COMPETITION_RESULT_MANAGE");
  const id = String(formData.get("id"));
  const entries = await db.entry.count({ where: { event: { competitionId: id } } });
  if (entries > 0) redirect(`/portal/competitions/${id}?error=hasentries`);
  const comp = await db.competition.findUnique({ where: { id }, select: { name: true } });
  await db.$transaction([db.compEvent.deleteMany({ where: { competitionId: id } }), db.competition.delete({ where: { id } })]);
  await db.auditLog.create({ data: { userId: user.id, action: "COMPETITION_DELETE", entity: "Competition", entityId: id, detail: comp?.name ?? "" } });
  await refreshRankings();
  revalidatePath("/portal/competitions");
  redirect("/portal/competitions?ok=deleted");
}

export async function deleteEvent(formData: FormData) {
  await requireCap("COMPETITION_RESULT_MANAGE");
  const id = String(formData.get("id"));
  const ev = await db.compEvent.findUnique({ where: { id }, select: { competitionId: true, _count: { select: { entries: true } } } });
  if (!ev) redirect("/portal/competitions");
  if (ev._count.entries > 0) redirect(`/portal/competitions/${ev.competitionId}?error=evententries`);
  await db.compEvent.delete({ where: { id } });
  revalidatePath(`/portal/competitions/${ev.competitionId}`);
  redirect(`/portal/competitions/${ev.competitionId}`);
}
