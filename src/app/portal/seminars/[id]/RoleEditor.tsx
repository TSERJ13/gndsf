"use client";

// Role chips that open a small inline editor (opens inside the row, so the
// table never clips it). Closes itself after saving and shows progress.
import { useRef, useState, useTransition } from "react";
import { useT } from "@/lib/i18n/client";

const OPTIONS = [["COACH", "მწვრთნელი"], ["ATHLETE", "ათლეტი"], ["SEMINAR_JUDGE", "მსაჯი"]] as const;

export default function RoleEditor({
  id,
  roles,
  chips,
  action,
}: {
  id: string;
  roles: string[];
  chips: React.ReactNode;
  action: (fd: FormData) => Promise<void>;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} className="flex items-center gap-1" title={t("როლის შეცვლა")} aria-expanded={open}>
        {chips}
        <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 text-neutral-400 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <form
          ref={form}
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            if (!fd.getAll("roles").length) return setError(true);
            setError(false);
            start(async () => {
              await action(fd);
              setOpen(false);
            });
          }}
          className="mt-2 w-full max-w-[220px] space-y-1.5 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-sm"
        >
          <input type="hidden" name="id" value={id} />
          <div className="text-[11px] font-semibold text-neutral-500">{t("როლი (შეიძლება რამდენიმე)")}</div>
          {OPTIONS.map(([k, l]) => (
            <label key={k} className="flex items-center gap-2">
              <input type="checkbox" name="roles" value={k} defaultChecked={roles.includes(k)} className="h-4 w-4 accent-[#7a1620]" />
              {t(l)}
            </label>
          ))}
          {error && <p className="text-xs text-red-700">{t("მონიშნეთ ერთი მაინც.")}</p>}
          <div className="flex gap-2 pt-1">
            <button disabled={pending} className="flex-1 rounded-lg bg-[#7a1620] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
              {pending ? t("ინახება…") : t("შენახვა")}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs">
              {t("გაუქმება")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
