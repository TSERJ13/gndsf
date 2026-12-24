import { normalizeGePhone } from "../../../lib/gosms";

export const LOGO_MAX_BYTES = 1024 * 1024;
export const EMAIL_CODE_LEN = 6;
export const SMS_CODE_LEN = 4; // must match the OTP length configured for the GoSMS API key

export type ApplyError =
  | "fields" | "phone" | "email" | "shortpass" | "mismatch" | "logo" | "storage" | "exists" | "pending"
  | "limit" | "send" | "code" | "tries" | "wait" | "expired" | "verify" | "failed";

type Fields = { name: string; city: string; phone: string; contactName: string; email: string; password: string; passwordConfirm: string };

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export function checkApplication(f: Fields): ApplyError | null {
  if (!f.name || !f.city || !f.phone || !f.contactName || !f.email) return "fields";
  if (!isEmail(f.email)) return "email";
  if (!normalizeGePhone(f.phone)) return "phone"; // the SMS code can only go to a Georgian mobile
  if (f.password.length < 8) return "shortpass";
  if (f.password !== f.passwordConfirm) return "mismatch";
  return null;
}

// The English name is written with Latin letters: Georgian letters typed there are converted.
const LATIN: Record<string, string> = {
  ა: "a", ბ: "b", გ: "g", დ: "d", ე: "e", ვ: "v", ზ: "z", თ: "t", ი: "i", კ: "k", ლ: "l", მ: "m", ნ: "n", ო: "o",
  პ: "p", ჟ: "zh", რ: "r", ს: "s", ტ: "t", უ: "u", ფ: "p", ქ: "k", ღ: "gh", ყ: "q", შ: "sh", ჩ: "ch", ც: "ts",
  ძ: "dz", წ: "ts", ჭ: "ch", ხ: "kh", ჯ: "j", ჰ: "h",
};
export const toLatin = (v: string) => v.replace(/[\u10D0-\u10FF]/g, (c) => LATIN[c] ?? "");
