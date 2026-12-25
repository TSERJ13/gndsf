"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { useLang } from "@/lib/i18n/client";
import { matchesAll } from "@/lib/textMatch";
import DATA from "@/lib/syllabus.json";

type Step = { name: string; start?: string; finish?: string; timing?: string; notes?: string[] };
type Fig = Step & { d: string; n: number; subs?: Step[]; info?: string[]; list?: string[] };
const FIGS = DATA as Fig[];

const STANDARD = ["Waltz", "Tango", "Viennese Waltz", "Slow Foxtrot", "Quickstep"];
const LATIN = ["Samba", "Cha Cha Cha", "Rumba", "Paso Doble", "Jive"];
const DANCE_KA: Record<string, string> = {
  Waltz: "ვალსი",
  Tango: "ტანგო",
  "Viennese Waltz": "ვენური ვალსი",
  "Slow Foxtrot": "სლოუ ფოქსტროტი",
  Quickstep: "ქვიქსტეპი",
  Samba: "სამბა",
  "Cha Cha Cha": "ჩა-ჩა-ჩა",
  Rumba: "რუმბა",
  "Paso Doble": "პასო დობლე",
  Jive: "ჯაივი",
};

// Note headings in the PDF ("General", "Couple Position/ Timing" …) → Georgian.
const LABEL_KA: [RegExp, string][] = [
  [/^general action$/i, "მოქმედება"],
  [/^general$/i, "ზოგადი"],
  [/^timing$/i, "ტაიმინგი"],
  [/^couple position$/i, "წყვილის პოზიცია"],
  [/^quantity of turn$/i, "შემობრუნება"],
  [/^foot placement$/i, "ფეხის დადგმა"],
  [/^foot action$/i, "ფეხის მოქმედება"],
  [/^lead.*shaping$/i, "წაყვანა და ფორმა"],
  [/^lead$/i, "წაყვანა"],
  [/^hold$/i, "ჩაჭიდება"],
  [/^shaping$/i, "ფორმა"],
  [/^rise and fall$/i, "აწევა-დაწევა"],
];
function splitNote(note: string, en: boolean): { label: string | null; text: string } {
  const m = note.match(/^[_\s]*([A-Za-z][A-Za-z /,-]{2,60}?)\s*:\s*(.+)$/);
  if (!m) return { label: null, text: note };
  const raw = m[1].trim();
  if (en) return { label: raw, text: m[2] };
  const parts = raw.split(/\s*[/,]\s*/).filter(Boolean);
  const ka = parts.map((p) => LABEL_KA.find(([re]) => re.test(p.trim()))?.[1]);
  if (ka.some((x) => !x)) return { label: raw, text: m[2] };
  return { label: [...new Set(ka)].join(" · "), text: m[2] };
}
const seeRef = (s: string, en: boolean) => s.replace(/^See \d\.\d\.(\d+)\s*/i, en ? "See No. $1 — " : "იხ. №$1 — ");

const GLOSSARY: [string, string, string][] = [
  ["LF / RF", "მარცხენა / მარჯვენა ფეხი", "Left / right foot"],
  ["L / R", "მარცხნივ / მარჯვნივ", "Left / right"],
  ["fwd / bwd", "წინ / უკან", "Forward / backward"],
  ["T / H", "ფეხის წვერი / ქუსლი", "Toe / heel"],
  ["PP", "პრომენადის პოზიცია", "Promenade position"],
  ["CBMP", "სხეულის საპირისპირო მოძრაობის პოზიცია", "Contrary body movement position"],
  ["LOD", "მოძრაობის ხაზი (ცეკვის მიმართულება)", "Line of dance"],
  ["Opp. / Same", "ერთმანეთის პირისპირ / ერთი მიმართულებით", "Opposing / same direction"],
  ["Diag.", "დიაგონალი", "Diagonal"],
  ["w/o Hold", "ჩაჭიდების გარეშე", "Without hold"],
  ["LH to RH", "მამაკაცის მარცხენა ხელი ქალის მარჯვენაში", "Man's left hand to lady's right hand"],
  ["&, a", "ტაქტის ნაწილი (სწრაფი ნაბიჯი)", "Part of a beat (quick step)"],
];

function Field({ label, value, mono }: { label: string; value?: string; mono?: boolean }) {
  if (!value) return null;
  return (
    <div className="flex gap-3 rounded-xl bg-neutral-50 px-3 py-2 sm:block sm:py-2.5">
      <div className="w-[76px] shrink-0 pt-px text-[11px] font-bold uppercase tracking-wider text-neutral-400 sm:w-auto">{label}</div>
      <div className={`text-[14px] text-neutral-800 sm:mt-0.5 ${mono ? "font-mono font-semibold tracking-wide" : ""}`}>{value}</div>
    </div>
  );
}

function StepBody({ s, en }: { s: Step; en: boolean }) {
  return (
    <>
      {(s.start || s.finish || s.timing) && (
        <div className="grid gap-1.5 sm:grid-cols-3 sm:gap-2">
          <Field label={en ? "Start" : "დაწყება"} value={s.start} />
          <Field label={en ? "Finish" : "დასრულება"} value={s.finish} />
          <Field label={en ? "Timing" : "ტაიმინგი"} value={s.timing} mono />
        </div>
      )}
      {s.notes && s.notes.length > 0 && (
        <ul className="mt-3 space-y-2">
          {s.notes.map((n, i) => {
            const { label, text } = splitNote(n, en);
            return (
              <li key={i} className="flex gap-2 text-[13.5px] leading-relaxed text-neutral-700">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#8B1E0F]/60" />
                <span>
                  {label && <span className="mr-1.5 inline-block rounded-md bg-[#8B1E0F]/10 px-1.5 py-px text-[11.5px] font-bold text-[#8B1E0F]">{label}</span>}
                  {text}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function FigureRow({ f, open, onToggle, showDance, en }: { f: Fig; open: boolean; onToggle: () => void; showDance: boolean; en: boolean }) {
  return (
    <li className={`rounded-2xl border bg-white transition ${open ? "border-[#8B1E0F]/30 shadow-sm" : "border-neutral-200"}`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-3 py-3 text-left sm:px-4">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[13px] font-bold tabular-nums ${open ? "bg-[#8B1E0F] text-white" : "bg-neutral-100 text-neutral-500"}`}>{f.n}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug text-neutral-900">{f.name}</span>
          {showDance && <span className="block text-[12px] text-neutral-500">{en ? f.d : DANCE_KA[f.d]}</span>}
        </span>
        {f.timing && <span className="hidden shrink-0 font-mono text-[12px] text-neutral-400 sm:block">{f.timing}</span>}
        <ChevronDown size={18} className={`shrink-0 text-neutral-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-neutral-100 px-3 pb-4 pt-3 sm:px-4">
          <StepBody s={f} en={en} />
          {f.info?.map((x, i) => (
            <p key={i} className="mt-3 text-[13.5px] leading-relaxed text-neutral-700">{seeRef(x, en)}</p>
          ))}
          {f.subs?.map((s, i) => (
            <div key={i} className="mt-4 rounded-xl border border-neutral-200 p-3">
              <div className="mb-2 text-[14px] font-bold text-neutral-900">
                <span className="mr-1.5 text-neutral-400">{f.n}.{i + 1}</span>
                {s.name}
              </div>
              <StepBody s={s} en={en} />
            </div>
          ))}
          {f.list && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {f.list.map((x, i) => (
                <li key={i} className="rounded-full bg-neutral-100 px-2.5 py-1 text-[12.5px] text-neutral-700">{x}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

export default function SyllabusExplorer() {
  const en = useLang() === "en";
  const [disc, setDisc] = useState<"st" | "la">("st");
  const [dance, setDance] = useState("Waltz");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [gloss, setGloss] = useState(false);

  const dances = disc === "st" ? STANDARD : LATIN;
  const count = useMemo(() => {
    const c: Record<string, number> = {};
    for (const f of FIGS) c[f.d] = (c[f.d] ?? 0) + 1;
    return c;
  }, []);
  const searching = q.trim().length > 0;
  const list = useMemo(
    () =>
      searching
        ? FIGS.filter((f) => matchesAll(q, [f.name, f.d, DANCE_KA[f.d], ...(f.subs?.map((s) => s.name) ?? []), ...(f.list ?? [])]))
        : FIGS.filter((f) => f.d === dance),
    [q, dance, searching],
  );

  const pickDisc = (d: "st" | "la") => {
    setDisc(d);
    setDance(d === "st" ? STANDARD[0] : LATIN[0]);
    setOpen(null);
  };

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="grid shrink-0 grid-cols-2 rounded-2xl bg-neutral-100 p-1 md:inline-grid">
          {(["st", "la"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => pickDisc(d)}
              className={`rounded-xl px-5 py-2 text-center text-[14px] font-bold transition ${disc === d && !searching ? "bg-white text-[#8B1E0F] shadow-sm" : "text-neutral-500"}`}
            >
              {d === "st" ? (en ? "Standard" : "სტანდარტი") : en ? "Latin" : "ლათინო"}
            </button>
          ))}
        </div>
        <label className="relative flex-1">
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(null);
            }}
            placeholder={en ? "Find a figure, e.g. Natural Turn" : "ფიგურის ძებნა, მაგ. Natural Turn"}
            className="w-full rounded-2xl border border-neutral-200 bg-white py-2.5 pl-10 pr-10 text-[15px] outline-none focus:border-[#8B1E0F]/50"
          />
          {searching && (
            <button type="button" onClick={() => setQ("")} aria-label={en ? "Clear" : "გასუფთავება"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-neutral-400 hover:text-neutral-700">
              <X size={16} />
            </button>
          )}
        </label>
      </div>

      {!searching && (
        <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
          {dances.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                setDance(d);
                setOpen(null);
              }}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-[14px] font-semibold transition ${dance === d ? "border-[#8B1E0F] bg-[#8B1E0F] text-white" : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300"}`}
            >
              {en ? d : DANCE_KA[d]}
              <span className={`rounded-full px-1.5 text-[11.5px] tabular-nums ${dance === d ? "bg-white/20" : "bg-neutral-100 text-neutral-500"}`}>{count[d]}</span>
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
        <h3 className="text-[18px] font-bold text-neutral-900">
          {searching ? (en ? `Found: ${list.length}` : `ნაპოვნია: ${list.length}`) : en ? dance : `${DANCE_KA[dance]} · ${dance}`}
        </h3>
        <span className="text-[12.5px] text-neutral-500">{en ? "Tap a figure for details" : "დააჭირეთ ფიგურას დეტალებისთვის"}</span>
      </div>

      {list.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-neutral-50 p-6 text-center text-[14px] text-neutral-500">
          {en ? "No such figure in the syllabus — it may not be danced in these competitions." : "ასეთი ფიგურა სილაბუსში არ არის — ამ შეჯიბრებებზე მისი შესრულება დაშვებული არ არის."}
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {list.map((f) => {
            const id = `${f.d}-${f.n}`;
            return <FigureRow key={id} f={f} en={en} showDance={searching} open={open === id} onToggle={() => setOpen(open === id ? null : id)} />;
          })}
        </ul>
      )}

      <div className="mt-8 rounded-2xl border border-neutral-200 bg-white">
        <button type="button" onClick={() => setGloss(!gloss)} aria-expanded={gloss} className="flex w-full items-center justify-between px-4 py-3.5 text-left">
          <span>
            <span className="block text-[15px] font-bold text-neutral-900">{en ? "Abbreviations" : "შემოკლებები"}</span>
            <span className="block text-[12.5px] text-neutral-500">{en ? "What LF, PP, CBMP and the rest mean" : "რას ნიშნავს LF, PP, CBMP და სხვა"}</span>
          </span>
          <ChevronDown size={18} className={`text-neutral-400 transition-transform ${gloss ? "rotate-180" : ""}`} />
        </button>
        {gloss && (
          <dl className="grid gap-x-6 gap-y-2 border-t border-neutral-100 px-4 pb-4 pt-3 sm:grid-cols-2">
            {GLOSSARY.map(([k, ka, e]) => (
              <div key={k} className="flex gap-3 text-[13.5px]">
                <dt className="w-24 shrink-0 font-mono font-semibold text-neutral-900">{k}</dt>
                <dd className="text-neutral-600">{en ? e : ka}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}
