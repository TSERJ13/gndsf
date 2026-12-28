import { CalendarDays, Clapperboard } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { fmtDate } from "@/lib/labels";
import { publishedVideos, videoTitle } from "@/lib/videos";
import GcCover from "@/components/video/GcCover";
import ThumbCover from "@/components/video/ThumbCover";
import VideoPopupCard from "@/components/video/VideoPopupCard";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ვიდეო არქივი"), description: t("სპორტული ცეკვების შეჯიბრებებისა და ღონისძიებების ვიდეოჩანაწერები.") };
}

// Recordings of tournaments and events (YouTube), newest first.
export default async function VideosPage() {
  const t = await getT();
  const videos = await publishedVideos();
  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-10 md:px-6">
        <h1 className="mb-3 text-3xl font-light uppercase tracking-wide text-black md:text-4xl lg:text-[40px]">{t("ვიდეო არქივი")}</h1>
        <p className="mb-10 max-w-2xl text-[15px] text-neutral-500">{t("ტურნირებისა და ღონისძიებების ჩანაწერები.")}</p>
        {videos.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-neutral-200 px-6 py-16 text-center text-neutral-500">
            <Clapperboard size={34} className="text-neutral-300" />
            {t("ვიდეოები მალე დაემატება.")}
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {videos.map((v) => (
              <VideoPopupCard
                key={v.id}
                youtubeId={v.youtubeId}
                title={videoTitle(v, t.lang)}
                thumb={v.cover === "gc2026" ? <GcCover title={t("საქართველოს თასი")} awards={t("წლის სპორტსმენის დაჯილდოვება")} /> : <ThumbCover youtubeId={v.youtubeId} />}
                playerCover={v.cover === "gc2026" ? undefined : <ThumbCover youtubeId={v.youtubeId} />}
              >
                <div className="p-5">
                  <h2 className="text-[16.5px] font-bold leading-snug text-neutral-900 transition-colors group-hover:text-[#8B1E0F]">{videoTitle(v, t.lang)}</h2>
                  {v.eventDate && (
                    <div className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-neutral-500">
                      <CalendarDays size={14} />
                      {fmtDate(v.eventDate, t.lang)}
                    </div>
                  )}
                </div>
              </VideoPopupCard>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
