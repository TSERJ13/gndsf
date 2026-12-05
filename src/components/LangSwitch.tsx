import { setLang } from "@/lib/i18n/actions";
import { getLang } from "@/lib/i18n/server";
import { getT } from "@/lib/i18n/server";

// "GE | EN" switcher: the active language is bold with an accent underline.
export default async function LangSwitch({ tone = "light" }: { tone?: "light" | "dark" }) {
  const t = await getT();
  const lang = await getLang();
  const base = tone === "dark" ? "text-white/70 hover:text-white" : "text-[#666] hover:text-[#B83A14]";
  const active = tone === "dark" ? "text-white border-white" : "text-black border-[#8B1E0F]";
  const btn = (code: "ka" | "en", label: string, aria: string) => (
    <button
      type="submit"
      name="lang"
      value={code}
      aria-label={aria}
      aria-current={lang === code ? "true" : undefined}
      className={`border-b-2 px-0.5 pb-0.5 text-[12px] font-bold tracking-[0.18em] transition-colors ${
        lang === code ? active : `border-transparent ${base}`
      }`}
    >
      {label}
    </button>
  );
  return (
    <form action={setLang} className="flex items-center gap-2" translate="no">
      {btn("ka", "GE", t("ქართული"))}
      <span aria-hidden className={tone === "dark" ? "text-white/40" : "text-[#bbb]"}>|</span>
      {btn("en", "EN", "English")}
    </form>
  );
}
