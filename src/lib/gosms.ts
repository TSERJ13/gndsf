// GoSMS.GE (https://api.gosms.ge) — OTP send / verify.
// Endpoints and payloads follow the vendor's official Node client
// (@gosmsge/gosmsge-node): POST {api_key, phone} → otp/send → {hash};
// POST {api_key, phone, hash, code} → otp/verify → {verify: boolean}.
// The code itself is generated and checked by GoSMS — we only keep the hash.
// Env: GOSMS_API_KEY.

const BASE = "https://api.gosms.ge/api";

export function smsConfigured() {
  return !!process.env.GOSMS_API_KEY;
}

// Georgian mobile → 995XXXXXXXXX (digits only). Returns null if it isn't one.
export function normalizeGePhone(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("00995")) d = d.slice(2);
  if (d.length === 10 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 9 && d.startsWith("5")) d = `995${d}`;
  return /^9955\d{8}$/.test(d) ? d : null;
}

async function post(path: string, body: Record<string, unknown>) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15_000);
  try {
    const res = await fetch(`${BASE}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: process.env.GOSMS_API_KEY, ...body }),
      signal: ctrl.signal,
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: res.ok, data };
  } finally {
    clearTimeout(t);
  }
}

export async function sendOtp(phone: string): Promise<{ ok: true; hash: string } | { ok: false }> {
  try {
    const { ok, data } = await post("otp/send", { phone });
    if (ok && data.success !== false && typeof data.hash === "string") return { ok: true, hash: data.hash };
    console.error("GoSMS otp/send failed:", JSON.stringify(data).slice(0, 300));
  } catch (e) {
    console.error("GoSMS otp/send error:", e);
  }
  return { ok: false };
}

export async function verifyOtp(phone: string, hash: string, code: string): Promise<boolean> {
  try {
    const { ok, data } = await post("otp/verify", { phone, hash, code });
    return ok && data.success !== false && data.verify === true;
  } catch (e) {
    console.error("GoSMS otp/verify error:", e);
    return false;
  }
}

// Plain (non-OTP) SMS. POST {api_key, to, from, text}; "from" must be a brand
// approved on the GoSMS account (default GNDSF, override with GOSMS_SENDER).
export async function sendSms(to: string, text: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { ok, data } = await post("sendsms", { to, from: process.env.GOSMS_SENDER || "GNDSF", text });
    if (ok && data.success !== false && !data.errorCode) return { ok: true };
    console.error("GoSMS sendsms failed:", JSON.stringify(data).slice(0, 300));
    const msg = typeof data.message === "string" ? data.message : typeof data.error === "string" ? data.error : "";
    return { ok: false, error: msg || "SMS ვერ გაიგზავნა." };
  } catch (e) {
    console.error("GoSMS sendsms error:", e);
    return { ok: false, error: "SMS სერვისთან კავშირი ვერ დამყარდა." };
  }
}
