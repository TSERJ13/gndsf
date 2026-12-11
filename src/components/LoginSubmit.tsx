"use client";

// The sign-in button. While the server checks the password it shows a
// full-screen brand moment (the logo filling with colour), so signing in
// feels deliberate instead of a frozen button.
import { createPortal, useFormStatus } from "react-dom";

export function LoginLogo() {
  return (
    <span className="login-logo" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="base" src="/brand/intro-logo.png" alt="" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="fill" src="/brand/intro-logo.png" alt="" />
    </span>
  );
}

export default function LoginSubmit({ label, waiting }: { label: string; waiting: string }) {
  const { pending } = useFormStatus();
  return (
    <>
      <button disabled={pending} className="btn-red !mt-6 w-full rounded-xl px-6 py-3.5 text-[15px] font-bold text-white shadow-sm transition disabled:opacity-80">
        {label}
      </button>
      {/* portal: the page sits inside an animated (transformed) container,
          which would trap a fixed overlay inside it */}
      {pending &&
        createPortal(
          <div className="login-wait" role="status" aria-live="polite">
            <LoginLogo />
            <b>GNDSF</b>
            <i />
            <span className="sr-only">{waiting}</span>
          </div>,
          document.body,
        )}
    </>
  );
}
