"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { clubApplicationReceived, federationNewApplication } from "@/lib/notify";
import { randomUUID } from "node:crypto";
import { uploadPhoto } from "@/lib/image";
import { checkApplication, type ApplyError } from "./validate";

// Public action — no auth required. Applicant sets their own email +
// password now; the password is hashed immediately and only the hash is
// stored, exactly like every other account in this system. Nothing is
// created in Club/User until a registry admin approves the request
// (see src/app/portal/club-registrations/actions.ts).
// Errors are returned (not redirected) so the typed fields stay on screen.
export async function submitClubRegistration(formData: FormData): Promise<{ error: ApplyError }> {
  // Hidden field only bots fill in.
  if (String(formData.get("website") ?? "")) redirect("/studio/apply?ok=submitted");

  const text = (key: string, max = 120) => String(formData.get(key) ?? "").trim().slice(0, max);
  const name = text("name");
  const city = text("city", 80);
  const phone = text("phone", 40);
  const contactName = text("contactName");
  const email = text("email", 160).toLowerCase();
  const password = String(formData.get("password") ?? "");
  const passwordConfirm = String(formData.get("passwordConfirm") ?? "");

  const invalid = checkApplication({ name, city, phone, contactName, email, password, passwordConfirm });
  if (invalid) return { error: invalid };

  const [existingUser, existingReg] = await Promise.all([
    db.user.findUnique({ where: { email } }),
    db.clubRegistration.findUnique({ where: { email } }),
  ]);
  if (existingReg?.status === "PENDING") return { error: "pending" };
  // A rejected studio may apply again; an approved one or any account may not.
  if (existingUser || (existingReg && existingReg.status !== "REJECTED")) return { error: "exists" };

  // Optional logo; a bad file never blocks the application.
  let logoUrl: string | null = null;
  try {
    logoUrl = await uploadPhoto(formData.get("logo"), `clubs/applications/${randomUUID()}`, "logo");
  } catch (e) {
    console.error("studio logo upload failed:", e);
  }

  const data = {
    name,
    city,
    phone,
    contactName,
    passwordHash: await bcrypt.hash(password, 10),
    status: "PENDING" as const,
  };
  try {
    if (existingReg) {
      await db.clubRegistration.update({
        where: { email },
        data: { ...data, logoUrl: logoUrl ?? existingReg.logoUrl, createdAt: new Date(), reviewedAt: null, reviewedById: null, rejectReason: null },
      });
    } else {
      await db.clubRegistration.create({ data: { ...data, email, logoUrl } });
    }
  } catch (e) {
    console.error("studio application failed:", e);
    return { error: "failed" };
  }

  await clubApplicationReceived(email, name);
  await federationNewApplication(
    "club",
    name,
    `სტუდია: ${name}\nქალაქი: ${city}\nხელმძღვანელი: ${contactName}\nელფოსტა: ${email}\nტელეფონი: ${phone}`,
  );

  redirect("/studio/apply?ok=submitted");
}
