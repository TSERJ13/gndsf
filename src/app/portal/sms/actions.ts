"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireCap } from "@/lib/rbac";
import { normalizeGePhone, sendSms, smsConfigured } from "@/lib/gosms";
import { personalize, SMS_MAX } from "@/lib/smsText";
import { loadSmsDirectory } from "./recipients";

export type SmsAudience = "studios" | "athletes" | "manual";
export type SendResult = { ok: true; total: number; sent: number; failed: number } | { ok: false; error: string };

const MAX_RECIPIENTS = 1500;

export async function sendSmsCampaign(input: { audience: SmsAudience; ids: string[]; manual: string; text: string }): Promise<SendResult> {
  const user = await requireCap("SMS_SEND");
  const text = String(input.text ?? "").trim();
  if (!text) return { ok: false, error: "ჩაწერე ტექსტი." };
  if (text.length > SMS_MAX) return { ok: false, error: "ტექსტი ძალიან გრძელია." };
  if (!smsConfigured()) return { ok: false, error: "SMS სერვისი არ არის ჩართული." };

  // Resolve numbers on the server — the browser only says *who*.
  const list: { phone: string; name: string }[] = [];
  if (input.audience === "manual") {
    for (const raw of String(input.manual ?? "").split(/[\n,;]+/)) {
      const p = normalizeGePhone(raw);
      if (p) list.push({ phone: p, name: "" });
    }
  } else {
    const ids = new Set((input.ids ?? []).map(String));
    const dir = await loadSmsDirectory();
    if (input.audience === "studios") {
      for (const c of dir.clubs) if (ids.has(c.id) && c.phone) list.push({ phone: c.phone, name: c.name });
    } else {
      for (const a of dir.athletes) if (ids.has(a.id) && a.phone) list.push({ phone: a.phone, name: a.firstName });
    }
  }
  // one SMS per number (siblings often share a parent's phone)
  const seen = new Set<string>();
  const recipients = list.filter((r) => (seen.has(r.phone) ? false : (seen.add(r.phone), true)));
  if (!recipients.length) return { ok: false, error: "ადრესატი არ არის — მონიშნე ვინმე სწორი ნომრით." };
  if (recipients.length > MAX_RECIPIENTS) return { ok: false, error: `ერთ ჯერზე მაქსიმუმ ${MAX_RECIPIENTS} ადრესატი.` };

  const campaign = await db.smsCampaign.create({
    data: { text, audience: input.audience, total: recipients.length, createdById: user.id },
  });

  const results: { phone: string; name: string; ok: boolean; error: string | null }[] = [];
  const queue = [...recipients];
  const worker = async () => {
    for (let r = queue.shift(); r; r = queue.shift()) {
      const res = await sendSms(r.phone, personalize(text, r.name));
      results.push({ ...r, ok: res.ok, error: res.ok ? null : res.error });
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));

  const sent = results.filter((r) => r.ok).length;
  const failed = results.length - sent;
  await db.$transaction([
    db.smsRecipient.createMany({ data: results.map((r) => ({ campaignId: campaign.id, phone: r.phone, name: r.name || r.phone, ok: r.ok, error: r.error })) }),
    db.smsCampaign.update({ where: { id: campaign.id }, data: { sent, failed } }),
    db.auditLog.create({ data: { userId: user.id, action: "SMS_CAMPAIGN", entity: "SmsCampaign", entityId: campaign.id, detail: `${sent}/${recipients.length}` } }),
  ]);
  revalidatePath("/portal/sms");
  return { ok: true, total: recipients.length, sent, failed };
}

export async function deleteSmsCampaign(id: string): Promise<{ ok: boolean; error?: string }> {
  await requireCap("SMS_SEND");
  await db.smsCampaign.delete({ where: { id } }).catch(() => null);
  revalidatePath("/portal/sms");
  return { ok: true };
}
