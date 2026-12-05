import { cookies } from "next/headers";
import { DEFAULT_LANG, LANG_COOKIE, isLang, makeT, type Lang, type TFn } from "./shared";
import { EN } from "./en";

export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : DEFAULT_LANG;
}

// Server components: `const t = await getT(); … {t("ქართული ტექსტი")}`
export async function getT(): Promise<TFn> {
  return makeT(await getLang(), EN);
}
