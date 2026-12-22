import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { auth } from "@/auth";
import { verifyWalletToken } from "@/lib/walletToken";
import { db } from "@/lib/db";
import { CATEGORY_LABELS, categoryFor } from "@/lib/labels";
import { clubName as clubDisplay } from "@/lib/clubName";

// Apple Wallet .pkpass for the athlete's own card.
// Requires (Vercel env, base64-encoded PEMs): APPLE_PASS_SIGNER_CERT,
// APPLE_PASS_SIGNER_KEY, APPLE_PASS_KEY_PASSPHRASE (optional), APPLE_WWDR_CERT,
// APPLE_PASS_TYPE_ID (e.g. pass.ge.gndsf.license), APPLE_TEAM_ID.
export async function GET(req: Request) {
  const signerCert = process.env.APPLE_PASS_SIGNER_CERT;
  const signerKey = process.env.APPLE_PASS_SIGNER_KEY;
  const wwdr = process.env.APPLE_WWDR_CERT;
  const passTypeId = process.env.APPLE_PASS_TYPE_ID;
  const teamId = process.env.APPLE_TEAM_ID;
  if (!signerCert || !signerKey || !wwdr || !passTypeId || !teamId) {
    return NextResponse.json(
      { error: "Apple Wallet არ არის კონფიგურირებული (იხ. README)" },
      { status: 503 },
    );
  }

  // a signed link (opened in Safari from the app) or the signed-in athlete
  const athleteId =
    verifyWalletToken(new URL(req.url).searchParams.get("t")) ??
    ((await auth())?.user as { athleteId?: string } | undefined)?.athleteId;
  if (!athleteId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const a = await db.athlete.findUniqueOrThrow({
    where: { id: athleteId },
    include: { clubMemberships: { where: { endDate: null }, include: { club: true } } },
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
  const birth = a.birthDate ? new Date(a.birthDate).toISOString().slice(0, 10).split("-").reverse().join(".") : "—";

  const passJson = {
    formatVersion: 1,
    passTypeIdentifier: passTypeId,
    teamIdentifier: teamId,
    organizationName: "GNDSF",
    serialNumber: a.gid,
    description: "GNDSF სპორტსმენის ლიცენზია",
    logoText: "ლიცენზია",
    backgroundColor: "rgb(122,24,14)",
    foregroundColor: "rgb(255,255,255)",
    labelColor: "rgb(232,196,118)",
    sharingProhibited: true,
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
      primaryFields: [{ key: "name", label: nameEn || "სპორტსმენი", value: `${a.firstName} ${a.lastName}` }],
      secondaryFields: [
        { key: "gid", label: "GID", value: a.gid },
        { key: "category", label: "კატეგორია", value: CATEGORY_LABELS[categoryFor(a.birthDate)] },
      ],
      auxiliaryFields: [
        { key: "club", label: "კლუბი", value: club },
        { key: "status", label: "სტატუსი", value: a.isActive ? "აქტიური" : "შეჩერებული" },
      ],
      backFields: [
        { key: "b-name", label: "სპორტსმენი", value: `${a.firstName} ${a.lastName}${nameEn ? ` · ${nameEn}` : ""}` },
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
      wwdr: Buffer.from(wwdr, "base64"),
      signerCert: Buffer.from(signerCert, "base64"),
      signerKey: Buffer.from(signerKey, "base64"),
      signerKeyPassphrase: process.env.APPLE_PASS_KEY_PASSPHRASE,
    },
  );

  return new NextResponse(new Uint8Array(pass.getAsBuffer()), {
    headers: {
      "Content-Type": "application/vnd.apple.pkpass",
      "Content-Disposition": `attachment; filename="gndsf-${a.gid}.pkpass"`,
    },
  });
}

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
