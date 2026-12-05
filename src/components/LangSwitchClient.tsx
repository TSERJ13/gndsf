"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLang } from "@/lib/i18n/actions";

type Lang = "ka" | "en";

// Switches the language without a full page reload: the cookie is set by a server
// action and the current page is re-rendered in place (old content stays visible).
export default function LangSwitchClient({
  lang,
  tone,
  kaLabel,
}: {
  lang: Lang;
  tone: "light" | "dark";
  kaLabel: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const base = tone === "dark" ? "text-white/70 hover:text-white" : "text-[#666] hover:text-[#B83A14]";
  const active = tone === "dark" ? "text-white border-white" : "text-black border-[#8B1E0F]";

  const pick = (code: Lang) => {
    if (code === lang || pending) return;
    start(async () => {
      const fd = new FormData();
      fd.set("lang", code);
      fd.set("noredirect", "1");
      await setLang(fd);
      router.refresh();
    });
  };

  const btn = (code: Lang, label: string, aria: string) => (
    <button
      type="button"
      onClick={() => pick(code)}
      aria-label={aria}
      aria-current={lang === code ? "true" : undefined}
      className={`border-b-2 px-0.5 pb-0.5 text-[12px] font-bold tracking-[0.18em] transition-colors ${
        lang === code ? active : `border-transparent ${base}`
      } ${pending ? "opacity-60" : ""}`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex items-center gap-2" translate="no">
      {btn("ka", "GE", kaLabel)}
      <span aria-hidden className={tone === "dark" ? "text-white/40" : "text-[#bbb]"}>|</span>
      {btn("en", "EN", "English")}
    </div>
  );
}
