import PageTitle from "@/components/portal/PageTitle";
import { Bell } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole, REGISTRY_ADMINS } from "@/lib/rbac";
import { fmtDate } from "@/lib/labels";
import { AUDIENCE_LABEL, pushConfigured, type Audience } from "@/lib/push";
import { sendPushAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "შეტყობინებები · ადმინი" };

export default async function PushPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; sent?: string; failed?: string; devices?: string }>;
}) {
  await requireRole(REGISTRY_ADMINS);
  const sp = await searchParams;
  const cfg = pushConfigured();
  const [devices, ios, android, recent] = await Promise.all([
    db.deviceToken.count(),
    db.deviceToken.count({ where: { platform: "ios" } }),
    db.deviceToken.count({ where: { platform: "android" } }),
    db.pushMessage.findMany({ orderBy: { createdAt: "desc" }, take: 15 }),
  ]);

  const input = "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  return (
    <div>
      <PageTitle icon={Bell}>შეტყობინებები (მობილური აპი)</PageTitle>
      <p className="mt-2 text-sm text-neutral-600">
        აპში დაყენებულია {devices} მოწყობილობა (iOS: {ios}, Android: {android}). სიახლისა და კალენდრის დამატებისას
        შეტყობინება ავტომატურად იგზავნება, თუ შესაბამის უჯრას მონიშნავთ. აქედან ნებისმიერი შეტყობინების გაგზავნა შეგიძლიათ.
      </p>

      {(!cfg.ios || !cfg.android) && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          გაგზავნა ჯერ არ არის გამართული:{!cfg.ios && " iOS (APNs გასაღები)"}{!cfg.ios && !cfg.android && ","}{!cfg.android && " Android (Firebase გასაღები)"}.
          გასაღებები Vercel-ის Environment Variables-ში უნდა დაემატოს.
        </p>
      )}
      {sp.ok && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          გაიგზავნა: {sp.sent} · ვერ გაიგზავნა: {sp.failed} · მოწყობილობა: {sp.devices}
        </p>
      )}
      {sp.error && <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">შეავსეთ სათაური და ტექსტი.</p>}

      <form action={sendPushAction} className="mt-6 max-w-xl space-y-4 rounded border border-neutral-200 bg-white p-5">
        <div>
          <label className={label} htmlFor="title">სათაური (მაქს. 100)</label>
          <input id="title" name="title" required maxLength={100} className={input} />
        </div>
        <div>
          <label className={label} htmlFor="body">ტექსტი (მაქს. 220)</label>
          <textarea id="body" name="body" rows={3} required maxLength={220} className={input} />
        </div>
        <div>
          <label className={label} htmlFor="url">გვერდი, რომელიც გაიხსნება (არასავალდებულო)</label>
          <input id="url" name="url" placeholder="/news/..., /seminars/gndsf-congress-2027" className={input} />
        </div>
        <div>
          <label className={label} htmlFor="audience">ვის</label>
          <select id="audience" name="audience" className={input} defaultValue="all">
            {(Object.keys(AUDIENCE_LABEL) as Audience[]).map((a) => (
              <option key={a} value={a}>{AUDIENCE_LABEL[a]}</option>
            ))}
          </select>
        </div>
        <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">გაგზავნა</button>
      </form>

      <h2 className="mt-10 text-lg font-semibold">ბოლო შეტყობინებები</h2>
      <div className="mt-3 overflow-x-auto rounded border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-[12px] font-semibold text-neutral-500">
            <tr><th className="px-3 py-2">თარიღი</th><th className="px-3 py-2">ტექსტი</th><th className="px-3 py-2">ვის</th><th className="px-3 py-2">გაიგზავნა</th></tr>
          </thead>
          <tbody>
            {recent.map((m) => (
              <tr key={m.id} className="border-t border-neutral-100">
                <td className="px-3 py-2 whitespace-nowrap">{fmtDate(m.createdAt)}</td>
                <td className="px-3 py-2"><b>{m.title}</b><div className="text-neutral-500">{m.body}</div></td>
                <td className="px-3 py-2">{AUDIENCE_LABEL[m.audience as Audience] ?? m.audience}</td>
                <td className="px-3 py-2">{m.sent}{m.failed ? ` / ✕${m.failed}` : ""}</td>
              </tr>
            ))}
            {recent.length === 0 && <tr><td colSpan={4} className="px-3 py-6 text-center text-neutral-400">ჯერ არაფერი გაგზავნილა.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
