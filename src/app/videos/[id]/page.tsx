import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays } from "lucide-react";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { fmtDate } from "@/lib/labels";
import { videoTitle } from "@/lib/videos";
import LivePlayer from "@/app/georgia-cup-2026/LivePlayer";
import ThumbCover from "@/components/video/ThumbCover";
import LiveShare from "@/app/georgia-cup-2026/LiveShare";

export const dynamic = "force-dynamic";

async function load(id: string) {
  return db.video.findFirst({ where: { id, published: true } }).catch(() => null);
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const v = await load((await params).id);
  return { title: v ? videoTitle(v, t.lang) : t("ვიდეო არქივი") };
}

export default async function VideoPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const v = await load((await params).id);
  if (!v) notFound();
  const title = videoTitle(v, t.lang);
  return (
    <div className="min-h-screen bg-[#0d0507] text-white">
      <div className="mx-auto max-w-5xl px-4 pb-20 pt-6 md:pt-10">
        <Link href="/videos" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/60 hover:text-white">
          <ArrowLeft size={15} />
          {t("ვიდეო არქივი")}
        </Link>
        <h1 className="mt-4 text-[24px] font-bold leading-tight md:text-[34px]">{title}</h1>
        {v.eventDate && (
          <div className="mt-2 inline-flex items-center gap-1.5 text-[13.5px] text-white/60">
            <CalendarDays size={15} className="text-[#e0b95f]" />
            {fmtDate(v.eventDate, t.lang)}
          </div>
        )}
        <div className="mt-6 rounded-[22px] bg-gradient-to-b from-[#e0b95f]/80 via-[#e0b95f]/15 to-[#e0b95f]/45 p-[1.5px] shadow-[0_40px_90px_-30px_rgba(0,0,0,.9)] md:rounded-[30px]">
          <div className="overflow-hidden rounded-[20.5px] bg-[#050203] md:rounded-[28.5px]">
            <LivePlayer id={v.youtubeId} live={false} title={title} cover={v.cover === "gc2026" ? undefined : <ThumbCover youtubeId={v.youtubeId} />} />
          </div>
        </div>
        <div className="pt-10">
          <LiveShare title={title} url={`https://gndsf.ge/videos/${v.id}`} />
        </div>
      </div>
    </div>
  );
}
