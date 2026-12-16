"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { Check, Plus, StickyNote, X } from "lucide-react";
import { addTask, toggleTask, deleteTask } from "./actions";
import { AdminTask } from "@prisma/client";
import { useT } from "@/lib/i18n/client";

type Op = { kind: "add"; task: AdminTask } | { kind: "toggle"; id: string; isDone: boolean } | { kind: "delete"; id: string };

// Personal notes: add / tick / delete instantly (optimistic), saved in the background.
export default function TodoList({ initialTasks }: { initialTasks: AdminTask[] }) {
  const t = useT();
  const [, start] = useTransition();
  const [tab, setTab] = useState<"open" | "done">("open");
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const [tasks, apply] = useOptimistic(initialTasks, (list: AdminTask[], op: Op) =>
    op.kind === "add"
      ? [op.task, ...list]
      : op.kind === "toggle"
        ? list.map((x) => (x.id === op.id ? { ...x, isDone: op.isDone } : x))
        : list.filter((x) => x.id !== op.id),
  );

  const open = tasks.filter((x) => !x.isDone);
  const done = tasks.filter((x) => x.isDone);
  const shown = tab === "open" ? open : done;

  const add = () => {
    const v = text.trim();
    if (!v) return;
    setText("");
    setTab("open");
    start(async () => {
      apply({ kind: "add", task: { id: `tmp-${Date.now()}`, text: v, isDone: false, userId: "", createdAt: new Date() } });
      const fd = new FormData();
      fd.set("text", v);
      await addTask(fd);
    });
    input.current?.focus();
  };
  const toggle = (x: AdminTask) => start(async () => { apply({ kind: "toggle", id: x.id, isDone: !x.isDone }); await toggleTask(x.id, !x.isDone); });
  const remove = (x: AdminTask) => start(async () => { apply({ kind: "delete", id: x.id }); await deleteTask(x.id); });

  const chip = (k: "open" | "done", label: string, n: number) => (
    <button
      type="button"
      onClick={() => setTab(k)}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold transition-colors ${tab === k ? "bg-[#8B1E0F] text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"}`}
    >
      {label}
      <span className={`tabular-nums ${tab === k ? "text-white/75" : "text-neutral-400"}`}>{n}</span>
    </button>
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
          <StickyNote size={19} />
        </span>
        <h2 className="min-w-0 flex-1 text-[15px] font-bold text-neutral-900">{t("ჩანაწერები")}</h2>
        <div className="flex w-full gap-1.5 sm:w-auto">
          {chip("open", t("აქტიური"), open.length)}
          {chip("done", t("შესრულებული"), done.length)}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        className="flex items-center gap-2 border-t border-neutral-100 px-4 py-3"
      >
        <input
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("ახალი ჩანაწერი…")}
          className="h-11 min-w-0 flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-[14.5px] outline-none transition-colors focus:border-[#8B1E0F] focus:bg-white"
        />
        <button
          aria-label={t("დამატება")}
          disabled={!text.trim()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F] text-white transition active:scale-95 disabled:opacity-40"
        >
          <Plus size={20} strokeWidth={2.6} />
        </button>
      </form>

      {shown.length === 0 ? (
        <div className="flex flex-col items-center gap-2 border-t border-neutral-100 px-4 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400">
            {tab === "open" ? <StickyNote size={22} /> : <Check size={22} />}
          </span>
          <span className="text-[13.5px] text-neutral-500">
            {tab === "open" ? (done.length ? t("ყველაფერი შესრულებულია.") : t("ჩანაწერები ჯერ არ გაქვთ.")) : t("შესრულებული ჩანაწერი ჯერ არ არის.")}
          </span>
        </div>
      ) : (
        <ul>
          {shown.map((x) => (
            <li key={x.id} className="group flex items-start gap-3 border-t border-neutral-100 px-4 py-3">
              <button
                type="button"
                aria-label={x.isDone ? t("დაბრუნება") : t("შესრულებულია")}
                onClick={() => toggle(x)}
                className={`mt-px flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                  x.isDone ? "border-green-600 bg-green-600 text-white" : "border-neutral-300 hover:border-[#8B1E0F]"
                }`}
              >
                {x.isDone && <Check size={13} strokeWidth={3.2} />}
              </button>
              <span className={`min-w-0 flex-1 break-words text-[14.5px] leading-snug ${x.isDone ? "text-neutral-400 line-through" : "text-neutral-800"}`}>{x.text}</span>
              <button
                type="button"
                aria-label={t("წაშლა")}
                onClick={() => remove(x)}
                className="-mr-1 shrink-0 rounded-lg p-1 text-neutral-300 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                <X size={17} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
