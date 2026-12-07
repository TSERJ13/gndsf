"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { shareCookieName, shareCookieValue, sharePasscode, verifySig } from "@/lib/seminar-share";

export async function unlockShare(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const sig = String(formData.get("sig") ?? "");
  const code = String(formData.get("code") ?? "").trim();
  if (!verifySig(id, sig)) redirect("/");
  await new Promise((r) => setTimeout(r, 700)); // slow down guessing
  if (code !== sharePasscode()) redirect(`/share/${id}/${sig}?error=1`);
  (await cookies()).set(shareCookieName(id), shareCookieValue(id), {
    httpOnly: true, secure: true, sameSite: "lax", path: "/share", maxAge: 60 * 60 * 12,
  });
  redirect(`/share/${id}/${sig}`);
}

export async function lockShare(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const sig = String(formData.get("sig") ?? "");
  (await cookies()).delete({ name: shareCookieName(id), path: "/share" });
  redirect(`/share/${id}/${sig}`);
}
