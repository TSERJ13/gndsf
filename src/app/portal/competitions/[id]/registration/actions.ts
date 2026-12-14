"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { CategoryFormat } from "@prisma/client";
import { db } from "@/lib/db";
import { requireCompAccess } from "@/lib/compAccess";
import { agesFromYears } from "@/lib/tournament";

const FORMATS: CategoryFormat[] = ["SOLO", "COUPLE", "DUO", "PROAM"];
const back = (id: string, q = "") => `/portal/competitions/${id}/registration${q}`;
const int = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n) : null;
};
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();

async function compYear(id: string) {
  const c = await db.competition.findUniqueOrThrow({ where: { id }, select: { startDate: true } });
  return c.startDate.getUTCFullYear();
}

export async function saveRegSettings(formData: FormData) {
  const id = str(formData.get("id"));
  const { access } = await requireCompAccess(id);
  const deadline = str(formData.get("registrationDeadline"));
  const currency = str(formData.get("currency"));
  await db.competition.update({
    where: { id },
    data: {
      registrationOpen: formData.get("registrationOpen") === "on",
      // typed as Tbilisi time (UTC+4)
      registrationDeadline: deadline ? new Date(`${deadline}:00+04:00`) : null,
      currency: ["GEL", "EUR", "USD"].includes(currency) ? currency : "GEL",
      ...(formData.has("supporters") ? { supporters: str(formData.get("supporters")) || null, supportersEn: str(formData.get("supportersEn")) || null } : {}),
      // only federation admins choose the organizer
      ...(access === "manage" && formData.has("organizerId")
        ? { organizerId: str(formData.get("organizerId")) || null }
        : {}),
    },
  });
  revalidatePath(back(id));
  redirect(back(id, "?ok=1"));
}

export async function addFromLibrary(formData: FormData) {
  const id = str(formData.get("id"));
  await requireCompAccess(id);
  const ids = formData.getAll("tpl").map(String);
  if (!ids.length) redirect(back(id, "?error=pick"));
  const [tpls, existing] = await Promise.all([
    db.categoryTemplate.findMany({ where: { id: { in: ids } }, orderBy: { sortOrder: "asc" } }),
    db.compCategory.findMany({ where: { competitionId: id }, select: { name: true, number: true } }),
  ]);
  const have = new Set(existing.map((c) => c.name));
  let n = existing.reduce((m, c) => Math.max(m, c.number), 0);
  const rows = tpls
    .filter((t) => !have.has(t.name))
    .map((t) => ({
      competitionId: id,
      number: ++n,
      group: t.group,
      name: t.name,
      format: t.format,
      minAge: t.minAge,
      maxAge: t.maxAge,
      dances: t.dances,
      fee: t.fee,
      gender: t.gender,
    }));
  if (rows.length) await db.compCategory.createMany({ data: rows });
  revalidatePath(back(id));
  redirect(back(id, `?ok=added&n=${rows.length}`));
}

function fields(formData: FormData, year: number) {
  const format = str(formData.get("format")) as CategoryFormat;
  const day = str(formData.get("day"));
  const { minAge, maxAge } = agesFromYears(int(formData.get("yearFrom")), int(formData.get("yearTo")), year);
  return {
    group: str(formData.get("group")) || "სხვა",
    name: str(formData.get("name")),
    format: FORMATS.includes(format) ? format : "SOLO",
    minAge,
    maxAge,
    dances: str(formData.get("dances")),
    fee: int(formData.get("fee")),
    day: day ? new Date(`${day}T00:00:00Z`) : null,
    startTime: str(formData.get("startTime")) || null,
    gender: (["FEMALE", "MALE"].includes(str(formData.get("gender"))) ? str(formData.get("gender")) : null) as "FEMALE" | "MALE" | null,
  };
}

export async function addCategory(formData: FormData) {
  const id = str(formData.get("id"));
  await requireCompAccess(id);
  const data = fields(formData, await compYear(id));
  if (!data.name) redirect(back(id, "?error=name"));
  const last = await db.compCategory.aggregate({ where: { competitionId: id }, _max: { number: true } });
  await db.compCategory.create({ data: { ...data, competitionId: id, number: (last._max.number ?? 0) + 1 } });
  revalidatePath(back(id));
  redirect(back(id, "?ok=1"));
}

export async function updateCategory(formData: FormData) {
  const catId = str(formData.get("catId"));
  const cat = await db.compCategory.findUniqueOrThrow({ where: { id: catId }, select: { competitionId: true } });
  await requireCompAccess(cat.competitionId);
  const data = fields(formData, await compYear(cat.competitionId));
  if (!data.name) redirect(back(cat.competitionId, "?error=name"));
  const number = int(formData.get("number"));
  await db.compCategory.update({ where: { id: catId }, data: { ...data, ...(number ? { number } : {}) } });
  revalidatePath(back(cat.competitionId));
  redirect(back(cat.competitionId, `?ok=1#c-${catId}`));
}

export async function deleteCategory(formData: FormData) {
  const catId = str(formData.get("catId"));
  const cat = await db.compCategory.findUniqueOrThrow({ where: { id: catId }, select: { competitionId: true } });
  await requireCompAccess(cat.competitionId);
  await db.compCategory.delete({ where: { id: catId } });
  revalidatePath(back(cat.competitionId));
  redirect(back(cat.competitionId, "?ok=deleted"));
}

// Number the categories 1..n in the current order (group, then number).
export async function renumber(formData: FormData) {
  const id = str(formData.get("id"));
  await requireCompAccess(id);
  const cats = await db.compCategory.findMany({ where: { competitionId: id }, orderBy: [{ number: "asc" }, { createdAt: "asc" }], select: { id: true } });
  await db.$transaction(cats.map((c, i) => db.compCategory.update({ where: { id: c.id }, data: { number: i + 1 } })));
  revalidatePath(back(id));
  redirect(back(id, "?ok=1"));
}
