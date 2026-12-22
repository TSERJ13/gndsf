import Image from "next/image";
import QRCode from "qrcode";
import { getT } from "@/lib/i18n/server";
import { CATEGORY_LABELS, categoryFor, fmtDate as fmtDateBase } from "@/lib/labels";
import { loadMe } from "@/lib/athleteApp";
import { code128Svg } from "@/lib/code128";
import { Band } from "../Hero";
import KeepAwake from "./KeepAwake";
import WalletButtons from "./WalletButtons";
import { appleWalletReady, googleWalletReady, walletToken } from "@/lib/walletToken";
import { clubName as clubDisplay } from "@/lib/clubName";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ჩემი ბარათი") };
}

export default async function AthleteCard() {
  const t = await getT();
  const { athlete, club } = await loadMe();
  const verifyUrl = `https://gndsf.ge/verify/${athlete.gid}`;
  const qr = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 560, errorCorrectionLevel: "M" });
  let barcode = "";
  try { barcode = code128Svg(athlete.gid, { height: 64, module: 2 }); } catch { /* GID with unsupported characters: QR only */ }
  const nameEn = athlete.firstNameEn && athlete.lastNameEn ? `${athlete.firstNameEn} ${athlete.lastNameEn}` : null;
  const row = "flex justify-between gap-4 border-b border-black/5 py-2 text-[13px]";

  return (
    <div>
      <Band title={t("ჩემი ბარათი")} />
      <div className="mx-auto max-w-lg px-4 pt-4">
        <div className="overflow-hidden rounded-3xl bg-white shadow-lg ring-1 ring-black/5">
          <div className="flex items-center justify-between bg-gradient-to-r from-[#8B1E0F] to-[#B83A14] px-5 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <Image src="/brand/logo-header.png" alt="" width={30} height={30} className="brightness-0 invert" />
              <div>
                <div className="text-[13px] font-bold tracking-[0.12em]">GNDSF</div>
                <div className="text-[9px] uppercase tracking-wider text-white/75">{t("სპორტსმენის ლიცენზია")}</div>
              </div>
            </div>
            <span className={`rounded-full px-3 py-0.5 text-[11px] font-bold ${athlete.isActive ? "bg-green-500/25 text-green-100" : "bg-black/30 text-red-100"}`}>
              {athlete.isActive ? t("აქტიური") : t("შეჩერებული")}
            </span>
          </div>

          <div className="flex items-start justify-between gap-3 px-5 pt-4">
            <div className="min-w-0">
              <div className="text-[22px] font-bold leading-tight">{athlete.firstName} {athlete.lastName}</div>
              {nameEn && <div className="text-[13px] text-neutral-500">{nameEn}</div>}
              <div className="mt-2 text-[18px] font-bold tracking-[0.12em] text-[#8B1E0F] tabular-nums">{athlete.gid}</div>
            </div>
            <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-neutral-100">
              {athlete.photoUrl ? (
                <Image src={athlete.photoUrl} alt="" fill className="object-cover" unoptimized />
              ) : (
                <div className="flex h-full items-center justify-center text-3xl font-bold text-neutral-300">{athlete.firstName[0]}</div>
              )}
            </div>
          </div>

          <div className="px-5 pt-3">
            <div className={row}><span className="text-neutral-500">{t("დაბადების თარიღი")}</span><span>{fmtDateBase(athlete.birthDate, t.lang)}</span></div>
            <div className={row}><span className="text-neutral-500">{t("ასაკობრივი კატეგორია")}</span><span>{CATEGORY_LABELS[categoryFor(athlete.birthDate)]}</span></div>
            <div className={row}><span className="text-neutral-500">{t("კლუბი")}</span><span className="text-right">{clubDisplay(club) ?? "—"}</span></div>
            <div className="flex justify-between gap-4 py-2 text-[13px]"><span className="text-neutral-500">{t("ლიცენზია")}</span><span>{new Date().getFullYear()} {t("სეზონი")}</span></div>
          </div>

          <div className="flex flex-col items-center px-5 pb-6 pt-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt={`QR: ${verifyUrl}`} width={220} height={220} className="rounded-xl" />
            {barcode && (
              <div className="mt-4 w-full max-w-[280px]">
                <div className="h-14 w-full overflow-hidden" dangerouslySetInnerHTML={{ __html: barcode }} />
                <div className="mt-1 text-center text-[12px] tracking-[0.25em] text-neutral-600 tabular-nums">{athlete.gid}</div>
              </div>
            )}
            <p className="mt-3 text-center text-[11px] text-neutral-400">{t("სკანირება ადასტურებს ლიცენზიას gndsf.ge-ზე")}</p>
          </div>
        </div>
        <WalletButtons apple={appleWalletReady()} google={googleWalletReady()} token={walletToken(athlete.id)} />
        <KeepAwake hint={t("ბარათის ჩვენებისას ეკრანი ჩართული დარჩება")} />
      </div>
    </div>
  );
}
