"use client";

import { useTransition, useState } from "react";
import { Check, Trash2, Plus, StickyNote } from "lucide-react";
import { addTask, toggleTask, deleteTask } from "./actions";
import { AdminTask } from "@prisma/client";
import { useT } from "@/lib/i18n/client";

export default function TodoList({ initialTasks }: { initialTasks: AdminTask[] }) {
  const t = useT();
  const [isPending, startTransition] = useTransition();
  const [text, setText] = useState("");

  const handleToggle = (id: string, current: boolean) => {
    startTransition(() => {
      toggleTask(id, !current);
    });
  };

  const handleDelete = (id: string) => {
    startTransition(() => {
      deleteTask(id);
    });
  };

  return (
    <div>
      <h2 className="mb-3 flex items-center gap-2 text-[16px] font-bold text-neutral-900">
        <StickyNote className="text-[#8B1E0F]" size={19} />
        {t("ჩანაწერები")}
        {initialTasks.length > 0 && <span className="text-[13px] font-semibold text-neutral-400">{initialTasks.filter((tx) => !tx.isDone).length}</span>}
      </h2>

      <form
        action={(formData) => {
          addTask(formData);
          setText("");
        }}
        className="flex items-center gap-2"
      >
        <input
          name="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("ახალი ჩანაწერი…")}
          required
          className="h-11 min-w-0 flex-1 rounded-xl border border-neutral-300 bg-white px-3.5 text-[15px] outline-none focus:border-[#8B1E0F]"
        />
        <button aria-label={t("დამატება")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F] text-white active:scale-95">
          <Plus size={20} strokeWidth={2.6} />
        </button>
      </form>

      {initialTasks.length === 0 ? (
        <p className="py-8 text-center text-[13.5px] text-neutral-400">{t("ჩანაწერები ჯერ არ გაქვთ.")}</p>
      ) : (
        <ul className={`mt-3 divide-y divide-neutral-100 ${isPending ? "opacity-70" : ""}`}>
          {initialTasks.map((task) => (
            <li key={task.id} className="flex items-start gap-3 py-2.5">
              <button
                type="button"
                aria-label={task.isDone ? t("დაბრუნება") : t("შესრულებულია")}
                onClick={() => handleToggle(task.id, task.isDone)}
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors ${
                  task.isDone ? "border-green-600 bg-green-600 text-white" : "border-neutral-300 hover:border-[#8B1E0F]"
                }`}
              >
                {task.isDone && <Check size={14} strokeWidth={3} />}
              </button>
              <span className={`min-w-0 flex-1 break-words text-[14.5px] leading-relaxed ${task.isDone ? "text-neutral-400 line-through" : "text-neutral-800"}`}>
                {task.text}
              </span>
              <button
                type="button"
                aria-label={t("წაშლა")}
                onClick={() => handleDelete(task.id)}
                className="shrink-0 rounded-lg p-1.5 text-neutral-300 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
