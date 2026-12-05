import { getLang, getT } from "@/lib/i18n/server";
import LangSwitchClient from "./LangSwitchClient";

// "GE | EN" switcher: the active language is bold with an accent underline.
export default async function LangSwitch({ tone = "light" }: { tone?: "light" | "dark" }) {
  const t = await getT();
  const lang = await getLang();
  return <LangSwitchClient lang={lang} tone={tone} kaLabel={t("ქართული")} />;
}
