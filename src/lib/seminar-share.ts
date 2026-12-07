import { createHmac, timingSafeEqual } from "crypto";

// Secret read-only link to a seminar's lists. The URL carries an HMAC of the seminar id
// (unguessable, never listed anywhere); opening it additionally needs the passcode.
const secret = () => {
  const s = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET missing");
  return s;
};
const hmac = (data: string) => createHmac("sha256", secret()).update(data).digest("hex");

export const sharePasscode = () => process.env.SEMINAR_SHARE_PASSCODE || "2224";

export const shareSig = (seminarId: string) => hmac(`share:${seminarId}`).slice(0, 24);
export const shareUrl = (seminarId: string) => `https://www.gndsf.ge/share/${seminarId}/${shareSig(seminarId)}`;

const safeEq = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
export const verifySig = (seminarId: string, sig: string) => safeEq(shareSig(seminarId), sig);

export const shareCookieName = (seminarId: string) => `sem_share_${seminarId.slice(0, 8)}`;
export const shareCookieValue = (seminarId: string) => hmac(`cookie:${seminarId}:${sharePasscode()}`);
export const verifyCookie = (seminarId: string, v: string | undefined) => !!v && safeEq(shareCookieValue(seminarId), v);

// Public (no passcode) schedule link: programme, individual lessons and exams only — names and times, no contact data.
export const scheduleSig = (seminarId: string) => hmac(`schedule:${seminarId}`).slice(0, 24);
export const scheduleUrl = (seminarId: string) => `https://www.gndsf.ge/schedule/${seminarId}/${scheduleSig(seminarId)}`;
export const verifyScheduleSig = (seminarId: string, sig: string) => safeEq(scheduleSig(seminarId), sig);
