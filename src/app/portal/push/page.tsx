import PageTitle from "@/components/portal/PageTitle";
import { Bell } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole, REGISTRY_ADMINS } from "@/lib/rbac";
import { fmtDate } from "@/lib/labels";
import { AUDIENCE_LABEL, pushConfigured, type Audience } from "@/lib/push";
import { sendPushAction } from "./actions";
import PushComposer from "./PushComposer";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("შეტყობინებები · ადმინი") };
}

export default async function PushPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; sent?: string; failed?: string; devices?: string }>;
}) {
  const t = await getT();
  await requireRole(REGISTRY_ADMINS);
  const sp = await searchParams;
  const cfg = pushConfigured();
  const [devices, ios, android, recent] = await Promise.all([
    db.deviceToken.count(),
    db.deviceToken.count({ where: { platform: "ios" } }),
    db.deviceToken.count({ where: { platform: "android" } }),
    db.pushMessage.findMany({ orderBy: { createdAt: "desc" }, take: 15 }),
  ]);

  const stat = "rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm";
  const audiences = (Object.keys(AUDIENCE_LABEL) as Audience[]).map((a) => ({ value: a, label: t(AUDIENCE_LABEL[a]) }));

  return (
    <div className="space-y-6">
      <div>
        <PageTitle icon={Bell}>{t("აპის შეტყობინებები")}</PageTitle>
        <p className="mt-2 max-w-3xl text-[14px] text-neutral-500">
          {t("სიახლისა და კალენდრის დამატებისას შეტყობინება ავტომატურად იგზავნება, თუ შესაბამის უჯრას მონიშნავთ. აქედან ნებისმიერი შეტყობინების გაგზავნა შეგიძლიათ.")}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { v: devices, l: t("მოწყობილობა") },
          { v: ios, l: "iOS" },
          { v: android, l: "Android" },
        ].map((x) => (
          <div key={x.l} className={stat}>
            <div className="text-[28px] font-black leading-none tabular-nums text-neutral-900">{x.v}</div>
            <div className="mt-1.5 text-[13px] text-neutral-500">{x.l}</div>
          </div>
        ))}
      </div>

      {(!cfg.ios || !cfg.android) && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[14px] text-amber-900">
          <div className="font-bold">{t("გაგზავნა ჯერ სრულად არ არის გამართული")}</div>
          <ul className="mt-1.5 space-y-0.5">
            {!cfg.ios && <li>{t("• iOS — აკლია APNs გასაღები")}</li>}
            {!cfg.android && <li>{t("• Android — აკლია Firebase გასაღები")}</li>}
          </ul>
          <p className="mt-1.5 text-[13px] text-amber-800">{t("გასაღებები Vercel-ის Environment Variables-ში უნდა დაემატოს.")}</p>
        </div>
      )}
      {sp.ok && (
        <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {t("გაიგზავნა:")} {sp.sent} {t("· ვერ გაიგზავნა:")} {sp.failed} {t("· მოწყობილობა:")} {sp.devices}
        </p>
      )}
      {sp.error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{t("შეავსეთ სათაური და ტექსტი.")}</p>}

      <PushComposer action={sendPushAction} audiences={audiences} devices={devices} />

      <section>
        <h2 className="mb-3 text-[13px] font-bold text-neutral-500">{t("ბოლო შეტყობინებები")}</h2>
        <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {recent.map((m) => (
            <li key={m.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="text-[14.5px] font-semibold text-neutral-900">{m.title}</div>
                <div className="text-[13px] text-neutral-500">{m.body}</div>
              </div>
              <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-600">
                {t(AUDIENCE_LABEL[m.audience as Audience]) ?? m.audience}
              </span>
              <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-[11px] font-bold text-green-800">
                {t("გაიგზავნა")} {m.sent}{m.failed ? ` · ✕${m.failed}` : ""}
              </span>
              <span className="text-[12px] tabular-nums text-neutral-400">{fmtDate(m.createdAt, t.lang)}</span>
            </li>
          ))}
          {recent.length === 0 && <li className="px-4 py-8 text-center text-[14px] text-neutral-400">{t("ჯერ არაფერი გაგზავნილა.")}</li>}
        </ul>
      </section>
    </div>
  );
}
