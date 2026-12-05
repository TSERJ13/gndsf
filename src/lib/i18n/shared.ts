export type Lang = "ka" | "en";
export const LANG_COOKIE = "gndsf_lang";
export const DEFAULT_LANG: Lang = "ka";

export function isLang(v: unknown): v is Lang {
  return v === "ka" || v === "en";
}

export type TFn = ((ka: string) => string) & { lang: Lang };

// Georgian text is the key. A missing English entry falls back to the
// Georgian original, so a forgotten string degrades gracefully instead of
// breaking a page (tests/i18n.test.ts fails the build if one is missing).
export function makeT(lang: Lang, en: Record<string, string>): TFn {
  const fn = lang === "ka" ? (ka: string) => ka : (ka: string) => en[ka] ?? ka;
  return Object.assign(fn, { lang });
}
