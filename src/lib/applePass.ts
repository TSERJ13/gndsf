import { createHmac, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import http2 from "node:http2";
import path from "node:path";
import { db } from "@/lib/db";
import { CATEGORY_LABELS, categoryFor } from "@/lib/labels";
import { clubName as clubDisplay } from "@/lib/clubName";
import { seasonStart } from "@/lib/season";
import type { Discipline } from "@prisma/client";

// Apple Wallet licence pass. Passes carry a webServiceURL, so Wallet registers
// each device with /api/wallet/apple/v1/… and we push an update when the
// athlete's rating or details change.
export const WALLET_WS_URL = "https://www.gndsf.ge/api/wallet/apple";

const env = () => {
  const e = {
    signerCert: process.env.APPLE_PASS_SIGNER_CERT,
    signerKey: process.env.APPLE_PASS_SIGNER_KEY,
    wwdr: process.env.APPLE_WWDR_CERT,
    passTypeId: process.env.APPLE_PASS_TYPE_ID,
    teamId: process.env.APPLE_TEAM_ID,
  };
  return Object.values(e).every(Boolean) ? (e as Record<keyof typeof e, string>) : null;
};
export const passTypeId = () => process.env.APPLE_PASS_TYPE_ID ?? "";

const secret = () => process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? "";
/** Per-pass token Wallet sends back as "Authorization: ApplePass <token>". */
export const passAuthToken = (serial: string) =>
  createHmac("sha256", secret()).update(`applepass:${serial}`).digest("base64url").slice(0, 32);

export function checkPassAuth(req: Request, serial: string) {
  const got = (req.headers.get("authorization") ?? "").replace(/^ApplePass\s+/i, "");
  const want = passAuthToken(serial);
  return !!secret() && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

const DISC_KA: Record<Discipline, string> = { STANDARD: "სტანდარტი", LATIN: "ლათინი", TEN_DANCE: "10 ცეკვა" };

// photos are stored as data: URIs, site paths or absolute links
async function photoBytes(url: string | null | undefined): Promise<Buffer | null> {
  if (!url) return null;
  try {
    if (url.startsWith("data:")) {
      const comma = url.indexOf(",");
      return comma > 0 ? Buffer.from(url.slice(comma + 1), "base64") : null;
    }
    const abs = url.startsWith("http") ? url : `https://www.gndsf.ge${url.startsWith("/") ? "" : "/"}${url}`;
    const r = await fetch(abs, { signal: AbortSignal.timeout(6000) });
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

export async function buildApplePass(where: { id: string } | { gid: string }): Promise<{ buffer: Buffer; gid: string } | null> {
  const cfg = env();
  if (!cfg) return null;
  const a = await db.athlete.findUnique({
    where: "id" in where ? { id: where.id } : { gid: where.gid },
    include: { clubMemberships: { where: { endDate: null }, include: { club: true } } },
  });
  if (!a) return null;

  const best = await db.rankingEntry.findFirst({
    where: {
      computedAt: { gte: seasonStart() },
      OR: [{ athleteId: a.id }, { partnership: { endDate: null, OR: [{ leaderId: a.id }, { followerId: a.id }] } }],
    },
    orderBy: { position: "asc" },
  });

  const assets = path.join(process.cwd(), "src/assets/pass");
  const [icon, icon2x, logo, logo2x, logo3x] = await Promise.all(
    ["icon.png", "icon@2x.png", "logo.png", "logo@2x.png", "logo@3x.png"].map((f) => readFile(path.join(assets, f))),
  );

  // the athlete's photo as the pass thumbnail (4:5, cropped to the face area)
  const thumbs: Record<string, Buffer> = {};
  const src = await photoBytes(a.photoUrl);
  if (src) {
    try {
      const sharp = (await import("sharp")).default;
      for (const [name, k] of [["thumbnail.png", 1], ["thumbnail@2x.png", 2], ["thumbnail@3x.png", 3]] as const) {
        thumbs[name] = await sharp(src).rotate().resize(72 * k, 90 * k, { fit: "cover", position: "attention" }).png().toBuffer();
      }
    } catch (e) {
      console.error("wallet thumbnail", e);
    }
  }

  const club = clubDisplay(a.clubMemberships[0]?.club) ?? "—";
  const season = String(new Date().getFullYear());
  const nameEn = a.firstNameEn && a.lastNameEn ? `${a.firstNameEn} ${a.lastNameEn}` : "";
  const nameKa = `${a.firstName} ${a.lastName}`;
  const birth = a.birthDate ? new Date(a.birthDate).toISOString().slice(0, 10).split("-").reverse().join(".") : "—";
  const category = CATEGORY_LABELS[categoryFor(a.birthDate)];
  const rating = best ? `#${best.position}` : "—";
  const ratingLabel = best ? `რეიტინგი · ${DISC_KA[best.discipline]}` : "რეიტინგი";

  const passJson = {
    formatVersion: 1,
    passTypeIdentifier: cfg.passTypeId,
    teamIdentifier: cfg.teamId,
    organizationName: "GNDSF",
    serialNumber: a.gid,
    description: "GNDSF სპორტსმენის ლიცენზია",
    logoText: "ლიცენზია",
    backgroundColor: "rgb(122,24,14)",
    foregroundColor: "rgb(255,255,255)",
    labelColor: "rgb(232,196,118)",
    sharingProhibited: true,
    webServiceURL: WALLET_WS_URL,
    authenticationToken: passAuthToken(a.gid),
    barcodes: [
      {
        format: "PKBarcodeFormatQR",
        message: `https://gndsf.ge/verify/${a.gid}`,
        messageEncoding: "iso-8859-1",
        altText: a.gid,
      },
    ],
    generic: {
      headerFields: [{ key: "season", label: "სეზონი", value: season }],
      // beside the photo: the rating, big; the name runs full width underneath
      // (no rating yet: the category takes that place)
      primaryFields: best
        ? [{ key: "rating", label: ratingLabel, value: rating, changeMessage: "რეიტინგი: %@" }]
        : [{ key: "category", label: "კატეგორია", value: category }],
      secondaryFields: [{ key: "name", label: nameEn || "სპორტსმენი", value: nameKa }],
      auxiliaryFields: [
        { key: "gid", label: "GID", value: a.gid },
        ...(best ? [{ key: "category", label: "კატეგორია", value: category }] : []),
        { key: "status", label: "სტატუსი", value: a.isActive ? "აქტიური" : "შეჩერებული", changeMessage: "სტატუსი: %@" },
      ],
      backFields: [
        { key: "b-name", label: "სპორტსმენი", value: `${nameKa}${nameEn ? ` · ${nameEn}` : ""}` },
        ...(best ? [{ key: "b-rating", label: ratingLabel, value: `${rating} · ${best.totalPoints} ქულა` }] : []),
        { key: "b-birth", label: "დაბადების თარიღი", value: birth },
        { key: "b-club", label: "კლუბი", value: club },
        { key: "b-verify", label: "ლიცენზიის შემოწმება", value: `https://gndsf.ge/verify/${a.gid}` },
        { key: "b-org", label: "გამცემი", value: "საქართველოს სპორტცეკვების ეროვნული ფედერაცია · gndsf.ge" },
      ],
    },
  };

  const { PKPass } = await import("passkit-generator");
  const pass = new PKPass(
    {
      "pass.json": Buffer.from(JSON.stringify(passJson)),
      "icon.png": icon,
      "icon@2x.png": icon2x,
      "logo.png": logo,
      "logo@2x.png": logo2x,
      "logo@3x.png": logo3x,
      ...thumbs,
    },
    {
      wwdr: Buffer.from(cfg.wwdr, "base64"),
      signerCert: Buffer.from(cfg.signerCert, "base64"),
      signerKey: Buffer.from(cfg.signerKey, "base64"),
      signerKeyPassphrase: process.env.APPLE_PASS_KEY_PASSPHRASE,
    },
  );
  return { buffer: pass.getAsBuffer(), gid: a.gid };
}

/**
 * Tell Wallet on every registered device that these passes changed; Wallet
 * then downloads the fresh pass. No serials = every registered pass.
 */
export async function pushPassUpdates(serials?: string[]) {
  const cfg = env();
  if (!cfg) return;
  const devices = await db.walletDevice.findMany({
    where: serials ? { serial: { in: serials } } : {},
    select: { pushToken: true },
    distinct: ["pushToken"],
  });
  if (!devices.length) return;
  const client = http2.connect("https://api.push.apple.com", {
    cert: Buffer.from(cfg.signerCert, "base64"),
    key: Buffer.from(cfg.signerKey, "base64"),
    passphrase: process.env.APPLE_PASS_KEY_PASSPHRASE,
  });
  client.on("error", (e) => console.error("wallet push", e));
  try {
    await Promise.all(
      devices.map(
        (d) =>
          new Promise<void>((resolve) => {
            const r = client.request({
              ":method": "POST",
              ":path": `/3/device/${d.pushToken}`,
              "apns-topic": cfg.passTypeId,
              "content-type": "application/json",
            });
            r.setTimeout(8000, () => r.close());
            r.on("response", async (h) => {
              // 410 = the device no longer has the pass
              if (h[":status"] === 410) await db.walletDevice.deleteMany({ where: { pushToken: d.pushToken } }).catch(() => {});
            });
            r.on("close", () => resolve());
            r.on("error", () => resolve());
            r.end("{}");
          }),
      ),
    );
  } finally {
    client.close();
  }
}

/** Refresh one athlete's pass on their devices (photo, name or status changed). */
export async function pushAthletePass(athleteId: string) {
  try {
    const a = await db.athlete.findUnique({ where: { id: athleteId }, select: { gid: true } });
    if (a) await pushPassUpdates([a.gid]);
  } catch (e) {
    console.error("wallet push", e);
  }
}
