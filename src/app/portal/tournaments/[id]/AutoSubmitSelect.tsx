"use client";

import type { ReactNode } from "react";

// A <select> that submits its form as soon as the value changes.
export function AutoSubmitSelect({ name, defaultValue, className, children }: { name: string; defaultValue?: string; className?: string; children: ReactNode }) {
  return (
    <select name={name} defaultValue={defaultValue} className={className} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
      {children}
    </select>
  );
}
