import { createHmac, timingSafeEqual } from "crypto";

// Short-lived signed link to an athlete's own Wallet pass, so the pass can be
// opened in Safari (outside the app, where there is no session).
const secret = () => process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? "";
const sig = (data: string) => createHmac("sha256", secret()).update(`wallet:${data}`).digest("base64url").slice(0, 32);

export function walletToken(athleteId: string, minutes = 15) {
  const exp = Math.floor(Date.now() / 1000) + minutes * 60;
  return `${athleteId}.${exp}.${sig(`${athleteId}.${exp}`)}`;
}

export function verifyWalletToken(t: string | null | undefined): string | null {
  if (!t || !secret()) return null;
  const [id, exp, s] = t.split(".");
  if (!id || !exp || !s || Number(exp) < Date.now() / 1000) return null;
  const want = Buffer.from(sig(`${id}.${exp}`)), got = Buffer.from(s);
  return want.length === got.length && timingSafeEqual(want, got) ? id : null;
}

export const appleWalletReady = () =>
  !!(process.env.APPLE_PASS_SIGNER_CERT && process.env.APPLE_PASS_SIGNER_KEY && process.env.APPLE_WWDR_CERT && process.env.APPLE_PASS_TYPE_ID && process.env.APPLE_TEAM_ID);
export const googleWalletReady = () => !!(process.env.GOOGLE_WALLET_ISSUER_ID && process.env.GOOGLE_WALLET_SA_EMAIL && process.env.GOOGLE_WALLET_SA_KEY);
