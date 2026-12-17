"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { requireUser, requireRole } from "@/lib/rbac";
import { sendMail } from "@/lib/mail";
import { uploadPhoto } from "@/lib/image";
import { accountDeleted, testMailContent } from "@/lib/notify";
import { renderEmailHtml, renderEmailText } from "@/lib/emailTemplate";
import { signOut } from "@/auth";
import { deleteUserAccount } from "@/lib/accountDeletion";

// The "GNDSF Athletes" app posts back="/athlete/profile" so the athlete stays inside the app.
const ATHLETE_APP_BACK = "/athlete/profile";
function backFor(role: string) {
  return role === "ATHLETE" ? ATHLETE_APP_BACK : "/portal/settings";
}

// Shared by staff (/portal/settings) and athletes (/cabinet):
// verify current password, set a new one, audit it.
export async function changeOwnPassword(formData: FormData) {
  const user = await requireUser();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const back = backFor(user.role);

  if (next.length < 8) redirect(`${back}?perror=short`);

  const dbUser = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  const ok = await bcrypt.compare(current, dbUser.passwordHash);
  if (!ok) redirect(`${back}?perror=wrong`);

  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(next, 10) },
  });
  await db.auditLog.create({
    data: { userId: user.id, action: "PASSWORD_CHANGE", entity: "User", entityId: user.id, detail: dbUser.email },
  });
  redirect(`${back}?pok=1`);
}

// Admin/President: send a test email to check that outgoing mail works.
export async function sendTestMail(formData: FormData) {
  const user = await requireRole(["SUPER_ADMIN", "PRESIDENT", "VICE_PRESIDENT"]);
  const to = String(formData.get("to") ?? "").trim();
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(to)) redirect("/portal/settings?mail=bad");
  try {
    await sendMail({
      to,
      subject: "GNDSF — სატესტო წერილი",
      text: renderEmailText(testMailContent(user.email ?? "")),
      html: renderEmailHtml(testMailContent(user.email ?? "")),
    });
  } catch (e) {
    console.error("test mail failed:", e);
    redirect("/portal/settings?mail=fail");
  }
  redirect("/portal/settings?mail=ok");
}

// Club manager: edit their own club's public contact details and logo.
export async function updateOwnClub(formData: FormData) {
  const user = await requireRole(["CLUB_MANAGER"]);
  if (!user.clubId) redirect("/portal/settings");
  const val = (k: string) => String(formData.get(k) ?? "").trim() || null;
  const city = val("city");
  const name = val("name");
  const nameEn = val("nameEn");
  const nameLang = formData.get("nameLang") === "en" ? "en" : "ka";
  if (!city || !name || (nameLang === "en" && !nameEn)) redirect("/portal/settings?club=fields");

  let logoUrl: string | undefined;
  const logo = formData.get("logo");
  if (logo instanceof File && logo.size > 0) {
    const url = await uploadPhoto(logo, `clubs/${user.clubId}`, "logo");
    if (!url) redirect("/portal/settings?club=logo");
    logoUrl = url;
  }

  await db.club.update({
    where: { id: user.clubId },
    data: {
      city,
      name: name!,
      nameEn,
      nameLang,
      address: val("address"),
      phone: val("phone"),
      email: val("email"),
      contactVisibility: ["public", "members", "hidden"].includes(String(formData.get("contactVisibility"))) ? String(formData.get("contactVisibility")) : "members",
      ...(logoUrl ? { logoUrl } : {}),
    },
  });
  await db.auditLog.create({
    data: { userId: user.id, action: "CLUB_SELF_UPDATE", entity: "Club", entityId: user.clubId },
  });
  redirect("/portal/settings?club=ok");
}

// Admin/President: really write (and delete) a tiny test file to both
// stores — photos (Vercel Blob) and ID documents (Cloudflare R2) — so a
// missing or wrong key shows up here, not on a studio's first upload.
export async function checkStorage() {
  await requireRole(["SUPER_ADMIN", "PRESIDENT", "VICE_PRESIDENT"]);
  const sharp = (await import("sharp")).default;
  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "#8B1E0F" } }).png().toBuffer();

  let photos = "missing";
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const { put, del } = await import("@vercel/blob");
      const b = await put("healthcheck/test.png", png, { access: "public", addRandomSuffix: true, contentType: "image/png" });
      await del(b.url);
      photos = "ok";
    } catch (e) {
      console.error("blob check failed:", e);
      photos = "fail";
    }
  }

  let docs = "missing";
  if (process.env.R2_ENDPOINT && process.env.R2_ACCESS_KEY_ID && process.env.R2_BUCKET_NAME) {
    try {
      const { putUpload } = await import("@/lib/storage");
      await putUpload("document", `healthcheck/${Date.now()}.png`, png, "image/png");
      docs = "ok";
    } catch (e) {
      console.error("r2 check failed:", e);
      docs = "fail";
    }
  }
  redirect(`/portal/settings?photos=${photos}&docs=${docs}`);
}

// Shared by staff (/portal/settings) and athletes (/cabinet): permanent
// self-service account deletion. Needs the current password and the
// confirmation box, so a stray tap in the app can't remove an account.
export async function deleteOwnAccount(formData: FormData) {
  const user = await requireUser();
  const back = backFor(user.role);
  const password = String(formData.get("password") ?? "");
  const confirmed = formData.get("confirm") === "yes";

  if (!confirmed) redirect(`${back}?derror=confirm#delete-account`);

  const dbUser = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  const ok = await bcrypt.compare(password, dbUser.passwordHash);
  if (!ok) redirect(`${back}?derror=wrong#delete-account`);

  const result = await deleteUserAccount(user.id);
  if (!result.ok) redirect(`${back}?derror=${result.reason}#delete-account`);
  await accountDeleted(dbUser.email); // best-effort, never throws

  await signOut({ redirectTo: back === ATHLETE_APP_BACK ? "/athlete/login?deleted=1" : "/?account=deleted" });
}

// Admin/President/VP: the terms text shown on /terms (blank paragraphs
// separate paragraphs). Empty = "coming soon".
export async function saveTerms(formData: FormData) {
  await requireRole(["SUPER_ADMIN", "PRESIDENT", "VICE_PRESIDENT"]);
  const value = String(formData.get("terms") ?? "").slice(0, 100_000);
  await db.siteSetting.upsert({ where: { key: "terms.text" }, create: { key: "terms.text", value }, update: { value } });
  const { revalidatePath } = await import("next/cache");
  revalidatePath("/terms");
  redirect("/portal/settings?terms=ok");
}

// Georgia Cup 2026 live page: the YouTube link shown there.
export async function saveStream(formData: FormData) {
  await requireRole(["SUPER_ADMIN", "PRESIDENT", "VICE_PRESIDENT"]);
  const { GC_STREAM_KEY } = await import("@/lib/live");
  const value = String(formData.get("stream") ?? "").trim().slice(0, 500);
  await db.siteSetting.upsert({ where: { key: GC_STREAM_KEY }, create: { key: GC_STREAM_KEY, value }, update: { value } });
  const { revalidatePath } = await import("next/cache");
  revalidatePath("/georgia-cup-2026");
  redirect("/portal/settings?stream=ok");
}
