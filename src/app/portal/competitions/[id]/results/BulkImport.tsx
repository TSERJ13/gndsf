"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ChevronDown, FileUp, Link2, Loader2, UploadCloud, X } from "lucide-react";
import Select from "@/components/Select";
import { useT } from "@/lib/i18n/client";
import { applyBulkResults, previewBulkResults, rematchBulkItem, type BulkPreview } from "./bulk";

// One place to load a whole tournament's results: TopTurnier HTML files, a
// results website link or pasted text. Every page is matched to a category
// and to the registered athletes, shown for checking, then saved at once.
const NEW = "__new";

export default function BulkImport({ compId }: { compId: string }) {
  const t = useT();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState<"" | "check" | "save">("");
  const [data, setData] = useState<BulkPreview | null>(null);
  const [publish, setPublish] = useState(true);
  const [done, setDone] = useState<{ saved: number; categories: number } | null>(null);

  // A ZIP of TopTurnier's output folder is unpacked here: every category folder
  // has an erg.htm (final result with rounds) — only those pages are needed.
  const addFiles = async (list: FileList | null) => {
    if (!list) return;
    const picked: File[] = [];
    for (const f of Array.from(list)) {
      if (!/\.zip$/i.test(f.name)) { picked.push(f); continue; }
      const { unzipSync } = await import("fflate");
      const all = unzipSync(new Uint8Array(await f.arrayBuffer()));
      const names = Object.keys(all).filter((n) => /\.html?$/i.test(n) && !n.startsWith("__MACOSX"));
      const erg = names.filter((n) => /(^|\/)erg\.html?$/i.test(n));
      for (const n of erg.length ? erg : names) {
        const parts = n.split("/");
        // a File name cannot hold "/", so the category folder goes in front
        const label = parts.length > 1 ? `${parts[parts.length - 2]} · ${parts[parts.length - 1]}` : n;
        picked.push(new File([all[n]], label, { type: "text/html" }));
      }
    }
    setFiles((f) => [...f, ...picked.filter((x) => !f.some((y) => y.name === x.name && y.size === x.size))]);
    setDone(null);
  };

  async function check() {
    setBusy("check");
    setDone(null);
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f));
    fd.set("url", url);
    fd.set("text", text);
    try {
      setData(await previewBulkResults(compId, fd));
    } finally {
      setBusy("");
    }
  }

  const setRated = (i: number, rated: boolean) => {
    if (!data) return;
    const items = data.items.slice();
    items[i] = { ...items[i], rated };
    setData({ ...data, items });
  };

  async function changeCat(i: number, catId: string) {
    if (!data) return;
    const it = data.items[i];
    const m = catId && catId !== NEW ? await rematchBulkItem(compId, catId, it.parts) : { rows: [], missing: catId === NEW ? [] : it.parts.map((p) => `${p.placement}. ${p.name}`) };
    const items = data.items.slice();
    items[i] = { ...it, catId: catId || null, rows: m.rows, missing: m.missing };
    setData({ ...data, items });
  }

  async function save() {
    if (!data) return;
    setBusy("save");
    try {
      const res = await applyBulkResults(
        compId,
        data.items
          .filter((i) => (i.catId === NEW && i.parts.length) || (i.catId && i.rows.length))
          .map((i) => (i.catId === NEW ? { catId: NEW, rows: [], title: i.title, parts: i.parts, rated: i.rated } : { catId: i.catId!, rows: i.rows, rated: i.rated })),
        publish,
      );
      setDone(res);
      setData(null);
      setFiles([]);
      setUrl("");
      setText("");
      router.refresh();
    } finally {
      setBusy("");
    }
  }

  const ratedCount = data?.items.filter((i) => i.catId && i.rated).length ?? 0;
  const ready = data?.items.filter((i) => (i.catId === NEW && i.parts.length) || (i.catId && i.rows.length)) ?? [];
  const matched = ready.reduce((n, i) => n + (i.catId === NEW ? i.parts.length : i.rows.length), 0);
  const missing = data?.items.reduce((n, i) => n + i.missing.length, 0) ?? 0;
  const input = "w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#8B1E0F]";

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <div className="border-b border-neutral-100 p-4 md:p-5">
        <h2 className="flex items-center gap-2 text-[16px] font-bold text-neutral-900">
          <UploadCloud size={18} className="text-[#8B1E0F]" />
          {t("შედეგების ატვირთვა")}
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-neutral-500">
          {t("ატვირთეთ TopTurnier-ის შედეგების ფაილები ან ჩასვით შედეგების საიტის ბმული. სისტემა თვითონ იპოვის კატეგორიებს და ათლეტებს, შეამოწმებთ და ერთად შეინახება.")}
        </p>
      </div>

      {done && (
        <p className="mx-4 mt-4 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800 md:mx-5">
          <CheckCircle2 size={16} />
          {t("შენახულია")}: {done.categories} {t("კატეგორია")}, {done.saved} {t("მონაწილე")}.
        </p>
      )}

      {!data && (
        <div className="space-y-3 p-4 md:p-5">
          <label
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files); }}
            className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed px-4 py-4 transition-colors hover:border-[#8B1E0F] ${over ? "border-[#8B1E0F] bg-[#8B1E0F]/5" : "border-neutral-300"}`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#8B1E0F]/10 text-[#8B1E0F]"><FileUp size={19} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-neutral-800">{t("აირჩიეთ ან ჩააგდეთ ფაილები")}</span>
              <span className="block text-[12px] text-neutral-500">{t("TopTurnier-ის საქაღალდის ZIP ან HTML გვერდები — ბევრი ერთად")}</span>
            </span>
            <input ref={fileRef} type="file" multiple accept=".zip,.htm,.html,.txt,application/zip,text/html,text/plain" className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          </label>
          {files.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {files.length > 8 && <span className="text-[12px] font-semibold text-neutral-600">{files.length} {t("ფაილი")}:</span>}
              {(showAll ? files : files.slice(0, 8)).map((f, i) => (
                <span key={i} className="inline-flex max-w-full items-center gap-1 rounded-full bg-neutral-100 py-1 pl-2.5 pr-1 text-[12px] text-neutral-700">
                  <span className="truncate">{f.name}</span>
                  <button type="button" aria-label={t("წაშლა")} onClick={() => setFiles(files.filter((_, j) => j !== i))} className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-neutral-200"><X size={12} /></button>
                </span>
              ))}
              {files.length > 8 && (
                <button type="button" onClick={() => setShowAll((v) => !v)} className="rounded-full px-2.5 py-1 text-[12px] font-semibold text-[#8B1E0F] hover:bg-[#8B1E0F]/5">
                  {showAll ? t("ნაკლები") : `+${files.length - 8}`}
                </button>
              )}
            </div>
          )}

          <div className="relative">
            <Link2 size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t("ან შედეგების საიტის ბმული (https://…)")} className={`${input} pl-9`} inputMode="url" />
          </div>

          <details className="group rounded-xl border border-neutral-200">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-[13px] font-medium text-neutral-600 [&::-webkit-details-marker]:hidden">
              {t("ან ჩასვით კოპირებული ტექსტი")}
              <ChevronDown size={16} className="ml-auto text-neutral-400 transition-transform group-open:rotate-180" />
            </summary>
            <div className="border-t border-neutral-100 p-3">
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} className={input} placeholder="Competition Listing …" />
            </div>
          </details>

          <button
            type="button"
            onClick={check}
            disabled={!!busy || (!files.length && !url.trim() && !text.trim())}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#8B1E0F] px-5 text-[14px] font-bold text-white transition-opacity hover:bg-[#741909] disabled:opacity-40 sm:w-auto"
          >
            {busy === "check" ? <><Loader2 size={16} className="animate-spin" />{t("მოწმდება…")}</> : t("შემოწმება")}
          </button>
        </div>
      )}

      {data && (
        <div className="space-y-3 p-4 md:p-5">
          {data.error && (
            <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              {data.error === "url" ? t("ბმული არასწორია.") : t("შედეგების ცხრილი ვერ ვიპოვე. ატვირთეთ კატეგორიის შედეგების გვერდი (სადაც „Competition Listing“ ან „Result of the Final“ წერია).")}
            </p>
          )}
          {data.items.length > 0 && (
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-neutral-50 px-2 py-2.5"><div className="text-[20px] font-black tabular-nums text-neutral-900">{ready.length}</div><div className="text-[11.5px] text-neutral-500">{t("კატეგორია")} · {ratedCount} {t("რეიტინგში")}</div></div>
              <div className="rounded-xl bg-green-50 px-2 py-2.5"><div className="text-[20px] font-black tabular-nums text-green-700">{matched}</div><div className="text-[11.5px] text-green-700">{data.items.some((i) => i.catId === NEW) ? t("შედეგი შეინახება") : t("დაემთხვა")}</div></div>
              <div className={`rounded-xl px-2 py-2.5 ${missing ? "bg-amber-50" : "bg-neutral-50"}`}><div className={`text-[20px] font-black tabular-nums ${missing ? "text-amber-700" : "text-neutral-400"}`}>{missing}</div><div className={`text-[11.5px] ${missing ? "text-amber-700" : "text-neutral-500"}`}>{t("ვერ მოიძებნა")}</div></div>
            </div>
          )}

          <ul className="space-y-2">
            {data.items.map((it, i) => (
              <li key={i} className={`rounded-xl border ${it.catId ? "border-neutral-200" : "border-amber-300 bg-amber-50/40"}`}>
                {it.catId === NEW && <p className="border-b border-neutral-100 px-3 py-2 text-[12px] text-blue-800">{t("ასეთი კატეგორია ტურნირში არ არის — შეიქმნება. ბაზაში არსებული სპორტსმენები სახელით დაემთხვევა, დანარჩენები სტუმრად ჩაიწერება.")}</p>}
                <div className="space-y-2 p-3">
                  <div className="flex items-start gap-2">
                    <span className="min-w-0 flex-1 text-[13px] text-neutral-500"><span className="font-semibold text-neutral-800">{it.title}</span>{it.source !== it.title && <span className="block truncate text-[11.5px]">{it.source}</span>}</span>
                    {it.catId === NEW ? (
                      <span className="shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-[11.5px] font-bold text-blue-800">{t("ახალი")} · {it.parts.length}</span>
                    ) : (
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-bold tabular-nums ${it.rows.length === it.parts.length ? "bg-green-100 text-green-800" : it.rows.length ? "bg-amber-100 text-amber-800" : "bg-neutral-100 text-neutral-500"}`}>
                        {it.rows.length}/{it.parts.length}
                      </span>
                    )}
                  </div>
                  <label className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition ${it.rated ? "bg-green-50 text-green-800" : "bg-neutral-100 text-neutral-600"}`}>
                    <input type="checkbox" checked={it.rated} onChange={(e) => setRated(i, e.target.checked)} className="h-4 w-4 accent-[#8B1E0F]" />
                    {it.rated ? t("რეიტინგში ითვლება") : t("რეიტინგში არ ითვლება")}
                  </label>
                  <Select value={it.catId ?? ""} onChange={(e) => changeCat(i, e.target.value)} placeholder={t("აირჩიეთ კატეგორია")}>
                    <option value="">{t("— არ შეინახოს —")}</option>
                    <option value={NEW}>{t("+ ახალი კატეგორია ამ გვერდიდან")}</option>
                    {data.cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </Select>
                </div>
                {(it.rows.length > 0 || it.missing.length > 0) && (
                  <details className="group border-t border-neutral-100">
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-[12.5px] text-neutral-500 [&::-webkit-details-marker]:hidden">
                      {t("მონაწილეები")}
                      {it.missing.length > 0 && <span className="text-amber-700">· {it.missing.length} {t("ვერ მოიძებნა")}</span>}
                      <ChevronDown size={15} className="ml-auto transition-transform group-open:rotate-180" />
                    </summary>
                    <ul className="divide-y divide-neutral-100 border-t border-neutral-100 text-[13px]">
                      {it.rows.map((r) => (
                        <li key={r.regId} className="flex items-center gap-2 px-3 py-1.5">
                          <span className="w-10 shrink-0 font-bold tabular-nums text-neutral-800">{r.placeTo ? `${r.place}-${r.placeTo}` : r.place}.</span>
                          <span className="min-w-0 flex-1 truncate text-neutral-700">{r.name}</span>
                          <CheckCircle2 size={14} className="shrink-0 text-green-600" />
                        </li>
                      ))}
                      {it.missing.map((m, j) => (
                        <li key={`m${j}`} className="flex items-center gap-2 px-3 py-1.5 text-amber-800">
                          <span className="min-w-0 flex-1 truncate">{m}</span>
                          <AlertTriangle size={14} className="shrink-0" />
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            ))}
          </ul>

          {missing > 0 && (
            <p className="text-[12px] leading-relaxed text-neutral-500">{t("„ვერ მოიძებნა“ — ასეთი მონაწილე ამ კატეგორიაში რეგისტრირებული არ არის. დანარჩენი შეინახება, მას კი ქვემოთ, კატეგორიაში ხელით მიუთითებთ ადგილს.")}</p>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-neutral-100 pt-3 sm:flex-row sm:items-center">
            <button type="button" onClick={() => setData(null)} className="h-11 rounded-xl px-4 text-sm font-medium text-neutral-600 hover:bg-neutral-100">{t("უკან")}</button>
            <label className="flex items-center gap-2 text-[13px] text-neutral-700 sm:ml-auto">
              <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} className="h-4 w-4 accent-[#8B1E0F]" />
              {t("მაშინვე გამოქვეყნდეს")}
            </label>
            <button
              type="button"
              onClick={save}
              disabled={!!busy || !ready.length}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#8B1E0F] px-5 text-[14px] font-bold text-white hover:bg-[#741909] disabled:opacity-40"
            >
              {busy === "save" ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
              {t("შენახვა")} ({ready.length})
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
