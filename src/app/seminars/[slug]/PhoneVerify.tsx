"use client";

import { useEffect, useState, useTransition } from "react";
import { sendSmsCode } from "./sms-actions";

const field =
  "mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-[#c49a5b]";
const lab = "block text-[11px] font-semibold uppercase tracking-wider text-white/60";

// Phone + SMS code. Submits three fields with the surrounding form:
// phone, otpHash, code — the server action verifies them with GoSMS.
export default function PhoneVerify() {
  const [phone, setPhone] = useState("");
  const [hash, setHash] = useState("");
  const [error, setError] = useState("");
  const [left, setLeft] = useState(0);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  function send() {
    setError("");
    start(async () => {
      const r = await sendSmsCode(phone);
      if (r.ok) {
        setHash(r.hash);
        setLeft(60);
      } else setError(r.error);
    });
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:col-span-2">
      <label className={lab}>
        მობილური * <span className="normal-case text-white/40">(მიიღებთ SMS კოდს)</span>
        <input
          name="phone"
          type="tel"
          required
          inputMode="tel"
          autoComplete="tel"
          placeholder="5XX XXX XXX"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className={field}
        />
      </label>
      <div>
        <div className={lab}>&nbsp;</div>
        <button
          type="button"
          onClick={send}
          disabled={pending || left > 0 || phone.replace(/\D/g, "").length < 9}
          className="mt-1 w-full rounded-lg border border-[#c49a5b] px-4 py-2.5 text-sm font-bold text-[#c49a5b] hover:bg-[#c49a5b]/10 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "იგზავნება…" : left > 0 ? `ხელახლა გაგზავნა (${left} წმ)` : hash ? "კოდის ხელახლა გაგზავნა" : "SMS კოდის გაგზავნა"}
        </button>
      </div>
      {hash && (
        <label className={`${lab} sm:col-span-2`}>
          SMS კოდი *
          <input
            name="code"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{4,8}"
            maxLength={8}
            placeholder="• • • •"
            className={`${field} max-w-[220px] text-center text-lg tracking-[0.4em]`}
          />
          <span className="mt-1 block text-xs normal-case text-emerald-300/80">კოდი გაიგზავნა ნომერზე. შეიყვანეთ და დააჭირეთ რეგისტრაციას.</span>
        </label>
      )}
      <input type="hidden" name="otpHash" value={hash} />
      {error && <p className="text-sm text-rose-300 sm:col-span-2">{error}</p>}
    </div>
  );
}
