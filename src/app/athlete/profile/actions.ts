"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { signOut } from "@/auth";
import { requireAthleteApp } from "@/lib/athleteApp";
import { uploadPhoto as uploadResized } from "@/lib/image";
import { pushAthletePass } from "@/lib/applePass";

export async function appLogout() {
  await signOut({ redirectTo: "/athlete/login" });
}

// Same pipeline as the website cabinet (browser shrink → WebP → blob), but returns to the app screen.
export async function appUploadPhoto(formData: FormData) {
  const { userId, athleteId } = await requireAthleteApp();
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) redirect("/athlete/profile?error=nofile");
  if (!process.env.BLOB_READ_WRITE_TOKEN) redirect("/athlete/profile?error=storage");
  let photoUrl: string | null = null;
  try {
    photoUrl = await uploadResized(file, `athletes/${athleteId}`);
  } catch (e) {
    console.error("photo upload failed:", e);
    redirect("/athlete/profile?error=storage");
  }
  if (!photoUrl) redirect("/athlete/profile?error=type");
  await db.athlete.update({ where: { id: athleteId }, data: { photoUrl } });
  await pushAthletePass(athleteId);
  await db.auditLog.create({
    data: { userId, action: "ATHLETE_PHOTO_UPLOAD", entity: "Athlete", entityId: athleteId, detail: `app ${Math.round(file.size / 1024)} KB` },
  });
  revalidatePath("/athlete", "layout");
  redirect("/athlete/profile?ok=photo");
}
