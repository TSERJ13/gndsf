"use server";

import { redirect } from "next/navigation";
import { requireRole, REGISTRY_ADMINS } from "@/lib/rbac";
import { pushToAudience, type Audience } from "@/lib/push";

const AUDIENCES: Audience[] = ["all", "athletes", "managers", "staff"];

export async function sendPushAction(formData: FormData) {
  const user = await requireRole(REGISTRY_ADMINS);
  const title = String(formData.get("title") ?? "").trim().slice(0, 100);
  const body = String(formData.get("body") ?? "").trim().slice(0, 220);
  const rawUrl = String(formData.get("url") ?? "").trim();
  const audience = String(formData.get("audience") ?? "all") as Audience;
  if (!title || !body || !AUDIENCES.includes(audience)) redirect("/portal/push?error=fields");
  // only site-internal links
  const url = rawUrl.startsWith("/") ? rawUrl : rawUrl.replace(/^https?:\/\/(www\.)?gndsf\.ge/i, "") || undefined;
  const r = await pushToAudience(audience, { title, body, url: url?.startsWith("/") ? url : undefined }, user.id);
  redirect(`/portal/push?ok=1&sent=${r.sent}&failed=${r.failed}&devices=${r.devices}`);
}
