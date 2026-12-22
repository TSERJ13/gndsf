import { createHmac, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import http2 from "node:http2";
import path from "node:path";
import { db } from "@/lib/db";
import { CATEGORY_LABELS, categoryFor } from "@/lib/labels";
import { clubName as clubDisplay } from "@/lib/clubName";
import { seasonStart } from "@/lib/season";
import { englishName } from "@/lib/translit";
import { ImageResponse } from "next/og";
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

  const club = a.clubMemberships[0]?.club;
  const clubEn = club ? club.nameEn || englishName(club.name) : "";
  const season = String(new Date().getFullYear());
  const nameEn = a.firstNameEn && a.lastNameEn ? `${a.firstNameEn} ${a.lastNameEn}` : englishName(`${a.firstName} ${a.lastName}`);
  const nameKa = `${a.firstName} ${a.lastName}`;
  const birth = a.birthDate ? new Date(a.birthDate).toISOString().slice(0, 10).split("-").reverse().join(".") : "—";
  const category = CATEGORY_LABELS[categoryFor(a.birthDate)];
  const rating = best ? `#${best.position}` : "—";
  const ratingLabel = best ? `რეიტინგი · ${DISC_KA[best.discipline]}` : "რეიტინგი";

  const strip = await renderStrip({ photo: await photoBytes(a.photoUrl), nameKa, nameEn, clubEn, category });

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
    storeCard: {
      headerFields: [{ key: "season", label: "სეზონი", value: season }],
      // photo, name and club are drawn into the strip image (renderStrip)
      secondaryFields: [
        { key: "gid", label: "GID", value: a.gid },
        { key: "rating", label: ratingLabel, value: rating, changeMessage: "რეიტინგი: %@" },
        { key: "status", label: "სტატუსი", value: a.isActive ? "აქტიური" : "შეჩერებული", changeMessage: "სტატუსი: %@" },
      ],
      backFields: [
        { key: "b-name", label: "სპორტსმენი", value: `${nameKa} · ${nameEn}` },
        ...(best ? [{ key: "b-rating", label: ratingLabel, value: `${rating} · ${best.totalPoints} ქულა` }] : []),
        { key: "b-birth", label: "დაბადების თარიღი", value: birth },
        { key: "b-club", label: "კლუბი", value: clubDisplay(club) || "—" },
        { key: "b-category", label: "კატეგორია", value: category },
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
      ...strip,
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

/**
 * The pass's strip (375×144 pt): photo with the category under it, the
 * Georgian name large, the English name and the club in English beneath.
 */
async function renderStrip(d: { photo: Buffer | null; nameKa: string; nameEn: string; clubEn: string; category: string }) {
  const K = 3; // drawn at @3x, scaled down for @2x/@1x
  const W = 375 * K, H = 144 * K;
  const sharp = (await import("sharp")).default;
  const fonts = path.join(process.cwd(), "src/assets/fonts");
  const [regular, bold] = await Promise.all([
    readFile(path.join(fonts, "NotoSansGeorgian-Regular.ttf")),
    readFile(path.join(fonts, "NotoSansGeorgian-Bold.ttf")),
  ]);
  let photo: string | null = null;
  if (d.photo) {
    try {
      const jpg = await sharp(d.photo).rotate().resize(80 * K, 100 * K, { fit: "cover", position: "attention" }).jpeg({ quality: 88 }).toBuffer();
      photo = `data:image/jpeg;base64,${jpg.toString("base64")}`;
    } catch (e) {
      console.error("wallet photo", e);
    }
  }
  const nameSize = d.nameKa.length > 22 ? 19 : d.nameKa.length > 16 ? 22 : 25;
  const img = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "flex-start", padding: `${8 * K}px ${16 * K}px 0`, background: "rgb(122,24,14)", fontFamily: "Noto", color: "#fff" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 80 * K }}>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} width={80 * K} height={100 * K} style={{ borderRadius: 8 * K, border: `${1.5 * K}px solid rgba(255,255,255,0.85)` }} />
          ) : (
            <div style={{ width: 80 * K, height: 100 * K, borderRadius: 8 * K, background: "rgba(255,255,255,0.12)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30 * K, fontWeight: 700 }}>
              {d.nameKa.slice(0, 1)}
            </div>
          )}
          <div style={{ marginTop: 6 * K, padding: `${2 * K}px ${8 * K}px`, borderRadius: 99 * K, background: "rgba(232,196,118,0.18)", color: "rgb(232,196,118)", fontSize: 11 * K, fontWeight: 700, letterSpacing: 0.5 * K }}>
            {d.category}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 16 * K, marginTop: 10 * K }}>
          <div style={{ fontSize: nameSize * K, fontWeight: 700, lineHeight: 1.15 }}>{d.nameKa}</div>
          <div style={{ marginTop: 5 * K, fontSize: 14 * K, color: "rgb(232,196,118)", fontWeight: 700 }}>{d.nameEn}</div>
          {d.clubEn && <div style={{ marginTop: 4 * K, fontSize: 12.5 * K, color: "rgba(255,255,255,0.78)" }}>{d.clubEn}</div>}
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        { name: "Noto", data: regular, weight: 400, style: "normal" },
        { name: "Noto", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
  const at3 = Buffer.from(await img.arrayBuffer());
  return {
    "strip@3x.png": at3,
    "strip@2x.png": await sharp(at3).resize(375 * 2, 144 * 2).png().toBuffer(),
    "strip.png": await sharp(at3).resize(375, 144).png().toBuffer(),
  };
}
