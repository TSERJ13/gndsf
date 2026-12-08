"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole, REGISTRY_ADMINS } from "@/lib/rbac";
import { pushToAudience } from "@/lib/push";
import { DEFAULT_COLORS, EVENT_KINDS, isHexColor, settingKey } from "@/lib/eventColors";

function refresh() {
  for (const p of ["/portal/calendar", "/calendar", "/"]) revalidatePath(p);
}

export async function saveEventColors(formData: FormData) {
  const user = await requireRole(REGISTRY_ADMINS);
  const reset = formData.get("reset") === "1";
  try {
    for (const kind of EVENT_KINDS) {
      const sent = String(formData.get(kind) ?? "");
      const value = !reset && isHexColor(sent) ? sent : DEFAULT_COLORS[kind];
      const key = settingKey(kind);
      await db.siteSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
    }
  } catch (e) {
    console.error("event colours not saved:", e);
    redirect("/portal/calendar?error=colors");
  }
  await db.auditLog.create({ data: { userId: user.id, action: "CALENDAR_COLORS", entity: "SiteSetting", entityId: "color" } });
  refresh();
  revalidatePath("/competitions");
  redirect("/portal/calendar?ok=colors");
}

export async function createEvent(formData: FormData) {
  const user = await requireRole(REGISTRY_ADMINS);
  const title = String(formData.get("title") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const date = String(formData.get("date") ?? "");
  const link = String(formData.get("link") ?? "").trim() || null;
  const isIntl = formData.get("isIntl") === "on";
  if (!title || !city || !date) redirect("/portal/calendar?error=fields");

  const e = await db.calendarEvent.create({
    data: { title, city, date: new Date(date), isIntl, link },
  });
  await db.auditLog.create({
    data: { userId: user.id, action: "CALENDAR_CREATE", entity: "CalendarEvent", entityId: e.id, detail: title },
  });
  if (formData.get("notifyPush") === "on") {
    await pushToAudience("all", { title: "ახალი ღონისძიება კალენდარში", body: `${title} — ${city}`, url: "/calendar" }, user.id);
  }
  refresh();
  redirect("/portal/calendar?ok=created");
}

export async function deleteEvent(formData: FormData) {
  const user = await requireRole(REGISTRY_ADMINS);
  const id = String(formData.get("id"));
  const e = await db.calendarEvent.delete({ where: { id } });
  await db.auditLog.create({
    data: { userId: user.id, action: "CALENDAR_DELETE", entity: "CalendarEvent", entityId: id, detail: e.title },
  });
  refresh();
  redirect("/portal/calendar?ok=deleted");
}

export async function updateEvent(formData: FormData) {
  const user = await requireRole(REGISTRY_ADMINS);
  const id = String(formData.get("id"));
  const title = String(formData.get("title") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const date = String(formData.get("date") ?? "");
  const link = String(formData.get("link") ?? "").trim() || null;
  const isIntl = formData.get("isIntl") === "on";
  if (!id || !title || !city || !date) redirect("/portal/calendar?error=fields");

  await db.calendarEvent.update({ where: { id }, data: { title, city, date: new Date(date), isIntl, link } });
  await db.auditLog.create({
    data: { userId: user.id, action: "CALENDAR_UPDATE", entity: "CalendarEvent", entityId: id, detail: title },
  });
  refresh();
  redirect("/portal/calendar?ok=updated");
}
