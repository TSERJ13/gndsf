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

  return (
    <div>
      <Band title={t("ჩემი ბარათი")} />
      <div className="mx-auto max-w-lg px-4 pt-4">
        <div className="relative overflow-hidden rounded-[26px] bg-[#fffaf3] shadow-xl ring-1 ring-[#c49a5b]/45">
          {/* emblem watermark */}
          <Image src="/brand/logo-header@2x.png" alt="" width={300} height={300} className="pointer-events-none absolute -left-14 top-40 opacity-[0.05]" />
          <div className="relative p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Image src="/brand/logo-header@2x.png" alt="" width={30} height={30} />
                <div className="leading-tight">
                  <div className="text-[12.5px] font-bold uppercase tracking-[0.18em] text-[#8B1E0F]">GNDSF</div>
                  <div className="text-[11px] text-neutral-500">{t("სპორტსმენის ლიცენზია")} · {new Date().getFullYear()}</div>
                </div>
              </div>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${athlete.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${athlete.isActive ? "bg-green-600" : "bg-red-600"}`} />
                {athlete.isActive ? t("აქტიური") : t("შეჩერებული")}
              </span>
            </div>

            <div className="mt-5 flex items-center gap-4">
              <div className="relative h-[128px] w-[100px] shrink-0 overflow-hidden rounded-2xl bg-[#f0e8dd] shadow-sm ring-1 ring-black/5">
                {athlete.photoUrl ? (
                  <Image src={athlete.photoUrl} alt="" fill className="object-cover" unoptimized />
                ) : (
                  <div className="flex h-full items-center justify-center text-4xl font-bold text-[#c49a5b]">{athlete.firstName[0]}</div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[21px] font-bold leading-[1.15] [overflow-wrap:anywhere]">{athlete.firstName} {athlete.lastName}</div>
                {nameEn && <div className="mt-0.5 truncate text-[12.5px] text-neutral-500">{nameEn}</div>}
                <div className="mt-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-400">GID</div>
                <div className="text-[18px] font-bold tracking-[0.12em] text-[#8B1E0F] tabular-nums">{athlete.gid}</div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2">
              {[
                [t("დაბადების თარიღი"), fmtDateBase(athlete.birthDate, t.lang)],
                [t("ასაკობრივი კატეგორია"), CATEGORY_LABELS[categoryFor(athlete.birthDate)]],
                [t("კლუბი"), clubDisplay(club) ?? "—"],
                [t("ლიცენზია"), `${new Date().getFullYear()} ${t("სეზონი")}`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-white/80 px-3 py-2.5 ring-1 ring-black/5">
                  <div className="text-[10.5px] font-medium text-neutral-500">{k}</div>
                  <div className="mt-0.5 truncate text-[13.5px] font-semibold text-neutral-900">{v}</div>
                </div>
              ))}
            </div>

            <div className="my-5 h-px bg-gradient-to-r from-transparent via-[#c49a5b]/70 to-transparent" />

            <div className="flex flex-col items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt={`QR: ${verifyUrl}`} width={210} height={210} className="rounded-2xl bg-white p-2 shadow-sm ring-1 ring-black/5" />
              {barcode && (
                <div className="mt-4 w-full max-w-[280px]">
                  <div className="h-12 w-full overflow-hidden" dangerouslySetInnerHTML={{ __html: barcode }} />
                  <div className="mt-1 text-center text-[11.5px] tracking-[0.25em] text-neutral-600 tabular-nums">{athlete.gid}</div>
                </div>
              )}
              <p className="mt-3 text-center text-[11px] text-neutral-400">{t("სკანირება ადასტურებს ლიცენზიას gndsf.ge-ზე")}</p>
            </div>
          </div>
        </div>
        <WalletButtons apple={appleWalletReady()} google={googleWalletReady()} token={walletToken(athlete.id)} />
        <KeepAwake hint={t("ბარათის ჩვენებისას ეკრანი ჩართული დარჩება")} />
      </div>
    </div>
  );
}
