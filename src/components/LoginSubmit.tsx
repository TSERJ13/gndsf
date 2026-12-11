"use client";

// The sign-in button. While the server checks the password it shows a
// full-screen brand moment (the logo filling with colour), so signing in
// feels deliberate instead of a frozen button.
import { createPortal, useFormStatus } from "react-dom";

export function LoginLogo() {
  // Fades in with a slight 3D turn, then settles and stays still;
  // the soft shadow underneath gives it depth.
  return (
    <span className="login-logo" aria-hidden>
      <span className="ll-3d">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/intro-logo.png" alt="" />
      </span>
      <i className="ll-shadow" />
    </span>
  );
}

export default function LoginSubmit({ label, waiting, org }: { label: string; waiting: string; org: string }) {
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
            <small>{org}</small>
            <i />
            <span className="sr-only">{waiting}</span>
          </div>,
          document.body,
        )}
    </>
  );
}
