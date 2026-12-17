import QRCode from "qrcode";
import sharp from "sharp";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { CATEGORY_LABELS, categoryFor, fmtDate } from "@/lib/labels";
import { code128Svg } from "@/lib/code128";
import { clubName as clubDisplay } from "@/lib/clubName";

export const dynamic = "force-dynamic";

// A compact copy of the signed-in athlete's licence card. The GNDSF Athletes app keeps it on the
// phone so the card can still be shown at the competition desk when there is no internet.
async function smallPhoto(url: string | null, origin: string): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url.startsWith("/") ? origin + url : url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    const jpg = await sharp(buf).rotate().resize(240, 300, { fit: "cover" }).jpeg({ quality: 72 }).toBuffer();
    return `data:image/jpeg;base64,${jpg.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const session = await auth();
  const u = session?.user as { role?: string; athleteId?: string | null } | undefined;
  if (u?.role !== "ATHLETE" || !u.athleteId) return Response.json({ error: "unauthorized" }, { status: 401 });

  const t = await getT();
  const athlete = await db.athlete.findUniqueOrThrow({
    where: { id: u.athleteId },
    include: { clubMemberships: { where: { endDate: null }, include: { club: true } } },
  });
  const club = athlete.clubMemberships[0]?.club ?? null;
  const verifyUrl = `https://gndsf.ge/verify/${athlete.gid}`;
  const qr = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 560, errorCorrectionLevel: "M" });
  let barcode = "";
  try { barcode = code128Svg(athlete.gid, { height: 64, module: 2 }); } catch { /* QR only */ }
  const nameEn = athlete.firstNameEn && athlete.lastNameEn ? `${athlete.firstNameEn} ${athlete.lastNameEn}` : null;

  return Response.json(
    {
      v: 1,
      savedAt: Date.now(),
      athleteId: athlete.id,
      title: t("სპორტსმენის ლიცენზია"),
      name: `${athlete.firstName} ${athlete.lastName}`,
      nameEn,
      initial: athlete.firstName[0] ?? "",
      gid: athlete.gid,
      active: athlete.isActive,
      statusLabel: athlete.isActive ? t("აქტიური") : t("შეჩერებული"),
      photo: await smallPhoto(athlete.photoUrl, new URL(req.url).origin),
      rows: [
        [t("დაბადების თარიღი"), fmtDate(athlete.birthDate, t.lang)],
        [t("ასაკობრივი კატეგორია"), CATEGORY_LABELS[categoryFor(athlete.birthDate)]],
        [t("კლუბი"), clubDisplay(club) ?? "—"],
        [t("ლიცენზია"), `${new Date().getFullYear()} ${t("სეზონი")}`],
      ],
      qr,
      barcode,
      scanHint: t("სკანირება ადასტურებს ლიცენზიას gndsf.ge-ზე"),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
