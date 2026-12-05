"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { LANG_COOKIE, isLang } from "./shared";

// Language switcher. The choice lives in a cookie, so URLs stay the same.
export async function setLang(formData: FormData) {
  const lang = formData.get("lang");
  if (!isLang(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  revalidatePath("/", "layout");
  if (formData.get("noredirect")) return; // called from the client switcher: it refreshes in place
  // back to the page the user was on (same-origin paths only)
  const ref = (await headers()).get("referer");
  let back = "/";
  try {
    if (ref) {
      const u = new URL(ref);
      if (u.host === (await headers()).get("host")) back = u.pathname + u.search;
    }
  } catch {}
  redirect(back);
}
