"use client";

import { useRef, useState } from "react";
import ConfirmDialog from "./ConfirmDialog";
import { useT } from "@/lib/i18n/client";

// Submit button that asks first in our own dialog (no browser confirm), then submits its form.
export default function ConfirmButton({
  message,
  className,
  title,
  children,
}: {
  message: string;
  className?: string;
  title?: string;
  children: React.ReactNode;
}) {
  const t = useT();
  const btn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button
        ref={btn}
        type="button"
        title={title}
        aria-label={title}
        className={className}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
      >
        {children}
      </button>
      <ConfirmDialog
        open={open}
        message={message}
        busy={busy}
        danger={!/(ჩავრთო|Activate)/.test(message)}
        confirmLabel={/(წავშალო|Delete)/.test(message) ? undefined : t("დადასტურება")}
        onClose={() => setOpen(false)}
        onConfirm={() => {
          setBusy(true);
          btn.current?.form?.requestSubmit();
        }}
      />
    </>
  );
}
