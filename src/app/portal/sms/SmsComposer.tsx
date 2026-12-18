"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, CheckCircle2, Hash, Search, Send, UserPlus, Users } from "lucide-react";
import Select from "@/components/Select";
import ConfirmDialog from "@/components/portal/ConfirmDialog";
import { useT } from "@/lib/i18n/client";
import { NAME_TOKEN, SMS_MAX, personalize, smsParts } from "@/lib/smsText";
import { sendSmsCampaign, type SmsAudience } from "./actions";
import type { SmsAthlete, SmsClub } from "./recipients";

const fmtPhone = (p: string) => `+995 ${p.slice(3, 6)} ${p.slice(6, 9)} ${p.slice(9)}`;
const normalize = (raw: string) => {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("00995")) d = d.slice(2);
  if (d.length === 10 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 9 && d.startsWith("5")) d = `995${d}`;
  return /^9955\d{8}$/.test(d) ? d : null;
};

type Row = { id: string; name: string; sub: string; phone: string | null; note?: string };

export default function SmsComposer({
  clubs,
  athletes,
  configured,
  initialClub,
}: {
  clubs: SmsClub[];
  athletes: SmsAthlete[];
  configured: boolean;
  initialClub?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [aud, setAud] = useState<SmsAudience>(initialClub ? "athletes" : "studios");
  const [q, setQ] = useState("");
  const [club, setClub] = useState(initialClub ?? "");
  const [picked, setPicked] = useState<Record<SmsAudience, Set<string>>>(() => ({
    studios: new Set(),
    athletes: new Set(initialClub ? athletes.filter((a) => a.clubId === initialClub && a.phone).map((a) => a.id) : []),
    manual: new Set(),
  }));
  const [manual, setManual] = useState("");
  const [text, setText] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ total: number; sent: number; failed: number } | null>(null);
  const [pending, start] = useTransition();
  const area = useRef<HTMLTextAreaElement>(null);

  const clubById = useMemo(() => new Map(clubs.map((c) => [c.id, c])), [clubs]);

  const rows: Row[] = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (aud === "studios")
      return clubs
        .filter((c) => !needle || c.name.toLowerCase().includes(needle) || c.city.toLowerCase().includes(needle))
        .map((c) => ({ id: c.id, name: c.name, sub: `${c.city} · ${c.athletes} ${t("ათლეტი")}`, phone: c.phone }));
    if (aud === "athletes")
      return athletes
        .filter((a) => (!club || a.clubId === club) && (!needle || a.name.toLowerCase().includes(needle)))
        .map((a) => ({
          id: a.id,
          name: a.name,
          sub: a.clubId ? clubById.get(a.clubId)?.name ?? "" : t("სტუდიის გარეშე"),
          phone: a.phone,
          note: a.parent ? t("მშობლის ნომერი") : undefined,
        }));
    return [];
  }, [aud, q, club, clubs, athletes, clubById, t]);

  const sel = picked[aud];
  const selectable = rows.filter((r) => r.phone);
  const allOn = selectable.length > 0 && selectable.every((r) => sel.has(r.id));

  function toggle(id: string) {
    setPicked((p) => {
      const s = new Set(p[aud]);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return { ...p, [aud]: s };
    });
  }
  function toggleAll() {
    setPicked((p) => {
      const s = new Set(p[aud]);
      for (const r of selectable) allOn ? s.delete(r.id) : s.add(r.id);
      return { ...p, [aud]: s };
    });
  }

  // final, de-duplicated recipient list (what the server will also compute)
  const recipients = useMemo(() => {
    const out: { phone: string; name: string }[] = [];
    if (aud === "manual") {
      for (const raw of manual.split(/[\n,;]+/)) {
        const p = normalize(raw);
        if (p) out.push({ phone: p, name: "" });
      }
    } else if (aud === "studios") {
      for (const c of clubs) if (picked.studios.has(c.id) && c.phone) out.push({ phone: c.phone, name: c.name });
    } else {
      for (const a of athletes) if (picked.athletes.has(a.id) && a.phone) out.push({ phone: a.phone, name: a.firstName });
    }
    const seen = new Set<string>();
    return out.filter((r) => (seen.has(r.phone) ? false : (seen.add(r.phone), true)));
  }, [aud, manual, picked, clubs, athletes]);

  const withPhone =
    aud === "studios" ? clubs.filter((c) => picked.studios.has(c.id) && c.phone).length
    : aud === "athletes" ? athletes.filter((a) => picked.athletes.has(a.id) && a.phone).length
    : recipients.length;
  const dupes = Math.max(0, withPhone - recipients.length);
  const manualBad = aud === "manual" ? manual.split(/[\n,;]+/).filter((s) => s.trim() && !normalize(s)).length : 0;
  const sample = recipients[0]?.name || (aud === "studios" ? t("სტუდია") : t("სახელი"));
  const preview = personalize(text, aud === "manual" ? "" : sample);
  const { parts, unicode } = smsParts(personalize(text, aud === "manual" ? "" : "XXXXXXXXXX"));
  const totalSms = parts * recipients.length;

  function insertName() {
    const el = area.current;
    if (!el) return setText((s) => s + NAME_TOKEN);
    const a = el.selectionStart ?? text.length;
    const b = el.selectionEnd ?? text.length;
    const next = text.slice(0, a) + NAME_TOKEN + text.slice(b);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + NAME_TOKEN.length, a + NAME_TOKEN.length);
    });
  }

  function send() {
    setError(null);
    start(async () => {
      const r = await sendSmsCampaign({ audience: aud, ids: [...picked[aud]], manual, text });
      if (!r.ok) return setError(t(r.error));
      setConfirm(false);
      setDone({ total: r.total, sent: r.sent, failed: r.failed });
      setText("");
      router.refresh();
    });
  }

  const tabs: { k: SmsAudience; label: string; icon: typeof Users; n: number }[] = [
    { k: "studios", label: t("სტუდიები"), icon: Building2, n: picked.studios.size },
    { k: "athletes", label: t("ათლეტები"), icon: Users, n: picked.athletes.size },
    { k: "manual", label: t("ნომრები"), icon: Hash, n: 0 },
  ];

  const input = "w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#8B1E0F]";

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      {/* ── recipients ── */}
      <section className="min-w-0 rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <div className="flex items-center gap-1 border-b border-neutral-100 p-2">
          {tabs.map(({ k, label, icon: Icon, n }) => (
            <button
              key={k}
              type="button"
              onClick={() => { setAud(k); setQ(""); setDone(null); }}
              className={`inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[13px] sm:gap-2 sm:px-3 sm:text-[13.5px] font-semibold transition sm:flex-none ${
                aud === k ? "bg-[#8B1E0F] text-white shadow-sm" : "text-neutral-600 hover:bg-neutral-100"
              }`}
            >
              <Icon size={16} />
              {label}
              {n > 0 && <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${aud === k ? "bg-white/20" : "bg-neutral-200"}`}>{n}</span>}
            </button>
          ))}
        </div>

        {aud === "manual" ? (
          <div className="space-y-2 p-4">
            <label className="text-[13px] font-semibold text-neutral-700" htmlFor="sms-manual">{t("ნომრები")}</label>
            <textarea
              id="sms-manual"
              rows={10}
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder={"599 12 34 56\n555 000 111, 577 222 333"}
              className={`${input} font-mono`}
            />
            <p className="text-[12.5px] text-neutral-500">
              {t("თითო ხაზზე ან მძიმით გამოყოფილი. მხოლოდ ქართული მობილური (5XX XXX XXX).")}
              {manualBad > 0 && <span className="ml-1 font-semibold text-amber-700">{t("არასწორი:")} {manualBad}</span>}
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("ძებნა…")} className={`${input} pl-9`} />
              </div>
              {aud === "athletes" && (
                <div className="sm:w-60">
                  <Select value={club} onChange={(e) => setClub(e.target.value)} className={input}>
                    <option value="">{t("ყველა სტუდია")}</option>
                    {clubs.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Select>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between border-y border-neutral-100 bg-neutral-50/70 px-4 py-2 text-[12.5px]">
              <button type="button" onClick={toggleAll} disabled={!selectable.length} className="inline-flex items-center gap-2 font-semibold text-neutral-700 hover:text-[#8B1E0F] disabled:opacity-40">
                <Box on={allOn} />
                {allOn ? t("მონიშვნის მოხსნა") : t("ყველას მონიშვნა")}
                <span className="font-normal text-neutral-400">({selectable.length})</span>
              </button>
              <span className="text-neutral-500">
                {t("მონიშნული:")} <b className="tabular-nums text-neutral-800">{sel.size}</b>
              </span>
            </div>
            <ul className="max-h-[520px] divide-y divide-neutral-100 overflow-y-auto">
              {rows.length === 0 && <li className="px-4 py-10 text-center text-sm text-neutral-400">{t("ვერაფერი მოიძებნა.")}</li>}
              {rows.map((r) => {
                const on = sel.has(r.id);
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      disabled={!r.phone}
                      onClick={() => toggle(r.id)}
                      className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition ${on ? "bg-[#8B1E0F]/[0.04]" : "hover:bg-neutral-50"} disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      <Box on={on} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold text-neutral-900">{r.name}</span>
                        <span className="block truncate text-[12px] text-neutral-500">{r.sub}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className={`block text-[12.5px] tabular-nums ${r.phone ? "text-neutral-700" : "text-neutral-400"}`}>
                          {r.phone ? fmtPhone(r.phone) : t("ნომერი არ არის")}
                        </span>
                        {r.note && <span className="block text-[11px] text-neutral-400">{r.note}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      {/* ── message ── */}
      <section className="h-fit space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm lg:sticky lg:top-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="sms-text" className="text-[13px] font-semibold text-neutral-700">{t("ტექსტი")}</label>
            {aud !== "manual" && (
              <button type="button" onClick={insertName} className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2 py-1 text-[12px] font-semibold text-neutral-600 hover:border-[#8B1E0F] hover:text-[#8B1E0F]">
                <UserPlus size={13} /> {t("სახელი")}
              </button>
            )}
          </div>
          <textarea
            id="sms-text"
            ref={area}
            rows={6}
            maxLength={SMS_MAX}
            value={text}
            onChange={(e) => { setText(e.target.value); setDone(null); }}
            placeholder={t("შეტყობინების ტექსტი…")}
            className={input}
          />
          <div className="mt-1 flex justify-between text-[11.5px] tabular-nums text-neutral-400">
            <span>{unicode ? t("ქართული: 70 სიმბოლო = 1 SMS") : t("ლათინური: 160 სიმბოლო = 1 SMS")}</span>
            <span>{[...text].length} · {parts} SMS</span>
          </div>
        </div>

        {text.trim() && (
          <div className="rounded-2xl bg-neutral-100 p-3">
            <div className="mb-1 text-[11px] font-semibold text-neutral-500">GNDSF</div>
            <div className="max-w-[90%] whitespace-pre-wrap break-words rounded-2xl rounded-tl-md bg-white px-3 py-2 text-[13.5px] leading-snug text-neutral-800 shadow-sm">
              {preview}
            </div>
          </div>
        )}

        <dl className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-neutral-50 py-2.5">
            <dt className="text-[11.5px] text-neutral-500">{t("ადრესატი")}</dt>
            <dd className="text-[20px] font-black tabular-nums text-neutral-900">{recipients.length}</dd>
          </div>
          <div className="rounded-xl bg-neutral-50 py-2.5">
            <dt className="text-[11.5px] text-neutral-500">{t("SMS სულ")}</dt>
            <dd className="text-[20px] font-black tabular-nums text-neutral-900">{totalSms}</dd>
          </div>
        </dl>
        {dupes > 0 && (
          <p className="-mt-2 text-[12px] text-neutral-500">{t("ერთ ნომერზე მხოლოდ ერთი SMS — გამოტოვებულია განმეორებული:")} {dupes}</p>
        )}

        {done && (
          <div className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 px-3 py-2.5 text-[13px] text-green-800">
            <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
            <span>
              {t("გაიგზავნა")} {done.sent}/{done.total}
              {done.failed > 0 && <> · <b className="text-red-700">{t("ვერ გაიგზავნა:")} {done.failed}</b></>}
            </span>
          </div>
        )}

        <button
          type="button"
          disabled={!configured || !text.trim() || !recipients.length || pending}
          onClick={() => { setError(null); setConfirm(true); }}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B1E0F] px-5 py-3 text-[14px] font-bold text-white shadow-sm transition hover:bg-[#741909] disabled:opacity-45"
        >
          <Send size={16} /> {t("გაგზავნა")}
        </button>
      </section>

      <ConfirmDialog
        open={confirm}
        danger={false}
        title={t("SMS-ის გაგზავნა")}
        message={`${t("გაიგზავნება")} ${recipients.length} ${t("ადრესატთან")} (${totalSms} SMS). ${t("გაგზავნის შემდეგ ვეღარ გააუქმებ.")}`}
        confirmLabel={pending ? t("იგზავნება…") : t("გაგზავნა")}
        busy={pending}
        error={error}
        onConfirm={send}
        onClose={() => setConfirm(false)}
      />
    </div>
  );
}

function Box({ on }: { on: boolean }) {
  return (
    <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border transition ${on ? "border-[#8B1E0F] bg-[#8B1E0F] text-white" : "border-neutral-300 bg-white"}`}>
      {on && <Check size={12} strokeWidth={3} />}
    </span>
  );
}
