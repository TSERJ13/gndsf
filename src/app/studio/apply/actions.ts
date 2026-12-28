"use server";

import bcrypt from "bcryptjs";
import { STUDIO_APPLY_OPEN } from "@/lib/flags";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { clubApplicationReceived, federationNewApplication } from "@/lib/notify";
import { confirmCode, isConfirmed, issueCode, type Channel } from "@/lib/contactCodes";
import { uploadPhoto } from "@/lib/image";
import { normalizeGePhone } from "@/lib/gosms";
import { checkApplication, LOGO_MAX_BYTES, toLatin, type ApplyError } from "./validate";

// Public actions — no auth required.
// The phone and the e-mail are each confirmed with a code right in the form; the
// application is accepted only with both confirmed. Nothing is created in Club/User
// until a registry admin approves it (see src/app/portal/club-registrations/actions.ts).
//
// Each StudioSignup row is one code sent to one address: an e-mail row has `phone` = "",
// a phone row has `email` = "". The name/city/password columns are not used.

async function taken(email: string): Promise<ApplyError | null> {
  const [user, reg] = await Promise.all([
    db.user.findUnique({ where: { email } }),
    db.clubRegistration.findUnique({ where: { email } }),
  ]);
  if (reg?.status === "PENDING") return "pending";
  // A rejected studio may apply again; an approved one or any account may not.
  return user || (reg && reg.status !== "REJECTED") ? "exists" : null;
}

export type { Channel };

export async function sendCode(channel: Channel, raw: string): Promise<{ id: string } | { error: ApplyError }> {
  return issueCode(channel, raw, channel === "email" ? (target) => taken(target) : undefined);
}

export async function checkCode(id: string, rawCode: string): Promise<{ ok: true } | { error: ApplyError }> {
  return confirmCode(id, rawCode);
}

export async function submitApplication(formData: FormData): Promise<{ ok: true } | { error: ApplyError }> {
  if (!STUDIO_APPLY_OPEN) return { error: "failed" };
  // Hidden field only bots fill in.
  if (String(formData.get("website") ?? "")) return { error: "failed" };

  const text = (key: string, max = 120) => String(formData.get(key) ?? "").trim().slice(0, max);
  const fields = {
    name: text("name"),
    nameEn: toLatin(text("nameEn")),
    city: text("city", 80),
    phone: text("phone", 40),
    contactName: text("contactName"),
    email: text("email", 160).toLowerCase(),
    password: String(formData.get("password") ?? ""),
    passwordConfirm: String(formData.get("passwordConfirm") ?? ""),
  };
  const invalid = checkApplication(fields);
  if (invalid) return { error: invalid };
  const phone = normalizeGePhone(fields.phone)!;

  try {
    // Both must be confirmed, recently, and for exactly the values being sent.
    const [mailOk, smsOk] = await Promise.all([
      isConfirmed(text("emailId", 60), "email", fields.email),
      isConfirmed(text("phoneId", 60), "phone", phone),
    ]);
    if (!mailOk || !smsOk) return { error: "verify" };

    const used = await taken(fields.email);
    if (used) return { error: used };

    let logoUrl: string | null = null;
    const logo = formData.get("logo");
    if (logo instanceof File && logo.size > 0) {
      if (logo.size > LOGO_MAX_BYTES) return { error: "logo" };
      if (!process.env.BLOB_READ_WRITE_TOKEN) {
        console.error("studio logo: BLOB_READ_WRITE_TOKEN is not set, file storage is not connected");
        return { error: "storage" };
      }
      logoUrl = await uploadPhoto(logo, `clubs/applications/${randomUUID()}`, "logo").catch((e) => {
        console.error("studio logo upload failed:", e);
        return null;
      });
      if (!logoUrl) return { error: "logo" };
    }

    const data = {
      name: fields.name,
      nameEn: fields.nameEn || null,
      city: fields.city,
      phone: `+${phone}`,
      contactName: fields.contactName,
      passwordHash: await bcrypt.hash(fields.password, 10),
      status: "PENDING" as const,
    };
    await db.clubRegistration.upsert({
      where: { email: fields.email },
      create: { ...data, email: fields.email, logoUrl },
      update: { ...data, logoUrl: logoUrl ?? undefined, createdAt: new Date(), reviewedAt: null, reviewedById: null, rejectReason: null },
    });
    await db.studioSignup.deleteMany({ where: { OR: [{ email: fields.email }, { phone }] } });
  } catch (e) {
    console.error("studio application failed:", e);
    return { error: "failed" };
  }
  await clubApplicationReceived(fields.email, fields.name);
  await federationNewApplication(
    "club",
    fields.name,
    `სტუდია: ${fields.name}\nქალაქი: ${fields.city}\nხელმძღვანელი: ${fields.contactName}\nელფოსტა: ${fields.email}\nტელეფონი: +${phone} (დადასტურებული)`,
  );
  return { ok: true };
}
