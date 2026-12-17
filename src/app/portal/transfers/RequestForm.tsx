"use client";
import Select from "@/components/Select";

import { useState, useTransition } from "react";
import { AlertCircle, Loader2, Search, Send } from "lucide-react";
import { lookupAthlete, requestTransfer } from "./actions";
import { useT } from "@/lib/i18n/client";
import { clubName as clubDisplay } from "@/lib/clubName";

type Found = Extract<Awaited<ReturnType<typeof lookupAthlete>>, { ok: true }>["athlete"];

// GID → preview the athlete → send. The request can only be sent after the
// preview, so the club sees exactly who it is asking for.
export default function RequestForm({ clubs }: { clubs?: { id: string; name: string }[] }) {
  const t = useT();
  const [gid, setGid] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const [sending, setSending] = useState(false);

  const look = () => {
    const v = gid.trim();
    if (!v) return;
    setErr(null);
    setFound(null);
    start(async () => {
      const r = await lookupAthlete(v);
      if (r.ok) setFound(r.athlete);
      else setErr(r.error);
    });
  };

  const errText: Record<string, string> = {
    not_found: t("სპორტსმენი ამ GID-ით ვერ მოიძებნა."),
    unauthorized: t("თქვენ არ გაქვთ ამ მოქმედების უფლება."),
  };
  const blocked = found ? (found.mine ? t("სპორტსმენი უკვე ამ კლუბშია.") : found.pending ? t("ამ სპორტსმენზე ტრანსფერის მოთხოვნა უკვე არსებობს.") : null) : null;

  return (
    <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <div className="px-4 pb-1 pt-4">
        <h2 className="text-[15px] font-bold text-neutral-900">{t("ახალი მოთხოვნა")}</h2>
        <p className="mt-0.5 text-[12.5px] text-neutral-500">{t("ჩაწერეთ სპორტსმენის GID — ჯერ ნახავთ, ვინ არის, მერე გაგზავნით.")}</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          look();
        }}
        className="flex items-center gap-2 px-4 py-3"
      >
        <input
          value={gid}
          onChange={(e) => {
            setGid(e.target.value.toUpperCase());
            setFound(null);
            setErr(null);
          }}
          placeholder={t("GID, მაგ. G904")}
          autoCapitalize="characters"
          className="h-11 min-w-0 flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-[15px] uppercase tabular-nums outline-none transition-colors placeholder:normal-case focus:border-[#8B1E0F] focus:bg-white"
        />
        <button
          aria-label={t("ძებნა")}
          disabled={!gid.trim() || busy}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-900 text-white transition active:scale-95 disabled:opacity-40"
        >
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Search size={18} />}
        </button>
      </form>

      {err && (
        <div className="mx-4 mb-4 flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-[13px] text-red-800">
          <AlertCircle size={16} className="shrink-0" />
          {errText[err] ?? t("შეცდომა.")}
        </div>
      )}

      {found && (
        <form action={requestTransfer} onSubmit={() => setSending(true)} className="border-t border-neutral-100">
          <input type="hidden" name="gid" value={found.gid} />
          <div className="flex items-center gap-3 px-4 py-3">
            {found.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={found.photoUrl} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[14px] font-bold text-neutral-500">
                {found.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold text-neutral-900">{found.name}</span>
              <span className="block truncate text-[12px] text-neutral-500">
                {found.gid} · {found.birthYear} · {found.club ? clubDisplay(found.club) : t("უკლუბო")}
              </span>
            </span>
          </div>
          {clubs && (
            <div className="px-4 pb-3">
              <label className="mb-1 block text-[12px] font-semibold text-neutral-500">{t("რომელ კლუბში გადადის")}</label>
              <Select name="toClubId" required className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-[14px] outline-none focus:border-[#8B1E0F]">
                <option value="">{t("— აირჩიეთ —")}</option>
                {clubs.filter((c) => c.id !== found.club?.id).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </div>
          )}
          <div className="px-4 pb-4">
            {blocked ? (
              <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900">
                <AlertCircle size={16} className="shrink-0" />
                {blocked}
              </div>
            ) : (
              <>
                <button disabled={sending} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#8B1E0F] text-[14px] font-bold text-white transition active:scale-[0.99] disabled:opacity-60">
                  {sending ? <Loader2 size={17} className="animate-spin" /> : <Send size={16} />}
                  {t("მოთხოვნის გაგზავნა")}
                </button>
                <p className="mt-2 text-[11.5px] leading-snug text-neutral-500">
                  {found.club
                    ? t("მოთხოვნა გაეგზავნება ამჟამინდელ კლუბს (ელფოსტითაც). დადასტურების შემდეგ სპორტსმენი თქვენს სიაში გამოჩნდება.")
                    : t("სპორტსმენს კლუბი არ აქვს — მოთხოვნას ფედერაცია დაადასტურებს.")}
                </p>
              </>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
