// Mobile push notifications.
//   iOS     → Apple APNs directly (HTTP/2, .p8 key)   — token = APNs device token
//   Android → Firebase Cloud Messaging HTTP v1         — token = FCM registration token
// Everything here is best-effort and a no-op until the credentials below are set
// (so the site never breaks because of push):
//   APNS_KEY_P8, APNS_KEY_ID, APNS_TEAM_ID, [APNS_BUNDLE_ID=ge.gndsf.app]
//   FCM_SERVICE_ACCOUNT  (service-account JSON, raw or base64)
import http2 from "node:http2";
import { SignJWT, importPKCS8 } from "jose";
import type { Role } from "@prisma/client";
import { db } from "./db";

export type Audience = "all" | "athletes" | "managers" | "staff";
export const AUDIENCE_LABEL: Record<Audience, string> = {
  all: "ყველა",
  athletes: "ათლეტები",
  managers: "კლუბის მენეჯერები",
  staff: "ფედერაციის თანამშრომლები",
};

export type PushPayload = { title: string; body: string; url?: string };

const BUNDLE_ID = () => process.env.APNS_BUNDLE_ID ?? "ge.gndsf.app";
// Second app "GNDSF Athletes": its iOS tokens are stored as platform "ios-athletes" because APNs needs the topic of the app that issued the token.
const ATHLETES_BUNDLE_ID = () => process.env.APNS_ATHLETES_BUNDLE_ID ?? "ge.gndsf.athletes";
const isIos = (platform: string) => platform === "ios" || platform === "ios-athletes";

export function pushConfigured() {
  return { ios: !!(process.env.APNS_KEY_P8 && process.env.APNS_KEY_ID && process.env.APNS_TEAM_ID), android: !!process.env.FCM_SERVICE_ACCOUNT };
}

function clip(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
function safeUrl(url?: string) {
  if (!url) return "/";
  return url.startsWith("/") ? url : "/";
}

// ───────────── APNs ─────────────
let apnsJwt: { token: string; at: number } | null = null;
async function apnsToken() {
  if (apnsJwt && Date.now() - apnsJwt.at < 40 * 60_000) return apnsJwt.token;
  const key = await importPKCS8(process.env.APNS_KEY_P8!.replace(/\\n/g, "\n"), "ES256");
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: process.env.APNS_KEY_ID! })
    .setIssuer(process.env.APNS_TEAM_ID!)
    .setIssuedAt()
    .sign(key);
  apnsJwt = { token, at: Date.now() };
  return token;
}

type SendResult = "ok" | "gone" | "fail";

function apnsRequest(host: string, jwt: string, deviceToken: string, body: string, topic: string): Promise<{ status: number; reason?: string }> {
  return new Promise((resolve) => {
    const client = http2.connect(`https://${host}`);
    client.on("error", () => resolve({ status: 0 }));
    const req = client.request({
      ":method": "POST",
      ":path": `/3/device/${deviceToken}`,
      authorization: `bearer ${jwt}`,
      "apns-topic": topic,
      "apns-push-type": "alert",
      "apns-priority": "10",
    });
    let data = "";
    let status = 0;
    req.on("response", (h) => { status = Number(h[":status"] ?? 0); });
    req.setEncoding("utf8");
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      client.close();
      let reason: string | undefined;
      try { reason = JSON.parse(data).reason; } catch { /* empty */ }
      resolve({ status, reason });
    });
    req.on("error", () => { client.close(); resolve({ status: 0 }); });
    req.setTimeout(10_000, () => { req.close(); client.close(); resolve({ status: 0 }); });
    req.end(body);
  });
}

async function sendApns(deviceToken: string, p: PushPayload, topic: string): Promise<SendResult> {
  const jwt = await apnsToken();
  const body = JSON.stringify({
    aps: { alert: { title: clip(p.title, 100), body: clip(p.body, 220) }, sound: "default" },
    url: safeUrl(p.url),
  });
  const prod = process.env.APNS_ENV !== "sandbox";
  let r = await apnsRequest(prod ? "api.push.apple.com" : "api.sandbox.push.apple.com", jwt, deviceToken, body, topic);
  // Builds run from Xcode use the sandbox gateway; TestFlight / App Store use production.
  if (r.reason === "BadDeviceToken" || r.reason === "DeviceTokenNotForTopic") {
    r = await apnsRequest(prod ? "api.sandbox.push.apple.com" : "api.push.apple.com", jwt, deviceToken, body, topic);
  }
  if (r.status === 200) return "ok";
  if (r.status === 410 || r.reason === "BadDeviceToken" || r.reason === "Unregistered") return "gone";
  console.error("APNs failed:", r.status, r.reason);
  return "fail";
}

// ───────────── FCM (Android) ─────────────
let fcmAccess: { token: string; exp: number } | null = null;
function fcmAccount(): { client_email: string; private_key: string; project_id: string } {
  const raw = process.env.FCM_SERVICE_ACCOUNT!.trim();
  const json = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
  return JSON.parse(json);
}
async function fcmToken() {
  if (fcmAccess && Date.now() < fcmAccess.exp - 60_000) return fcmAccess.token;
  const acc = fcmAccount();
  const key = await importPKCS8(acc.private_key, "RS256");
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/firebase.messaging" })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(acc.client_email)
    .setSubject(acc.client_email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt()
    .setExpirationTime("55m")
    .sign(key);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const j = await res.json();
  if (!j.access_token) throw new Error("FCM auth failed");
  fcmAccess = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3300) * 1000 };
  return fcmAccess.token;
}

async function sendFcm(deviceToken: string, p: PushPayload): Promise<SendResult> {
  const acc = fcmAccount();
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${acc.project_id}/messages:send`, {
    method: "POST",
    headers: { authorization: `Bearer ${await fcmToken()}`, "content-type": "application/json" },
    body: JSON.stringify({
      message: {
        token: deviceToken,
        notification: { title: clip(p.title, 100), body: clip(p.body, 220) },
        data: { url: safeUrl(p.url) },
        android: { priority: "HIGH", notification: { sound: "default" } },
      },
    }),
  });
  if (res.ok) return "ok";
  const txt = await res.text();
  if (res.status === 404 || txt.includes("UNREGISTERED") || txt.includes("INVALID_ARGUMENT")) return "gone";
  console.error("FCM failed:", res.status, txt.slice(0, 200));
  return "fail";
}

// ───────────── Public API ─────────────
function roleFilter(a: Audience): { role?: { in: Role[] } | Role; notIn?: Role[] } | null {
  if (a === "all") return null;
  if (a === "athletes") return { role: "ATHLETE" };
  if (a === "managers") return { role: "CLUB_MANAGER" };
  return { notIn: ["ATHLETE", "CLUB_MANAGER"] };
}

async function sendMany(tokens: { id: string; token: string; platform: string }[], p: PushPayload) {
  const cfg = pushConfigured();
  let sent = 0, failed = 0;
  const dead: string[] = [];
  const queue = tokens.filter((t) => (isIos(t.platform) ? cfg.ios : cfg.android));
  const worker = async () => {
    for (let t = queue.shift(); t; t = queue.shift()) {
      try {
        const r = isIos(t.platform) ? await sendApns(t.token, p, t.platform === "ios-athletes" ? ATHLETES_BUNDLE_ID() : BUNDLE_ID()) : await sendFcm(t.token, p);
        if (r === "ok") sent++;
        else { failed++; if (r === "gone") dead.push(t.id); }
      } catch (e) {
        failed++;
        console.error("push send error:", e);
      }
    }
  };
  await Promise.all(Array.from({ length: 10 }, worker));
  if (dead.length) await db.deviceToken.deleteMany({ where: { id: { in: dead } } }).catch(() => {});
  return { sent, failed };
}

export async function pushToAudience(audience: Audience, p: PushPayload, createdBy?: string | null) {
  try {
    const f = roleFilter(audience);
    const where = !f
      ? {}
      : f.role
        ? { user: { role: f.role as Role, isActive: true } }
        : { user: { role: { notIn: f.notIn }, isActive: true } };
    const tokens = await db.deviceToken.findMany({ where, select: { id: true, token: true, platform: true } });
    const r = await sendMany(tokens, p);
    await db.pushMessage.create({ data: { title: p.title, body: p.body, url: p.url ?? null, audience, sent: r.sent, failed: r.failed, createdBy: createdBy ?? null } });
    return { ...r, devices: tokens.length };
  } catch (e) {
    console.error("pushToAudience failed:", e);
    return { sent: 0, failed: 0, devices: 0 };
  }
}

export async function pushToUsers(userIds: string[], p: PushPayload) {
  try {
    if (!userIds.length) return;
    const tokens = await db.deviceToken.findMany({ where: { userId: { in: userIds } }, select: { id: true, token: true, platform: true } });
    await sendMany(tokens, p);
  } catch (e) {
    console.error("pushToUsers failed:", e);
  }
}
