import { getT } from "@/lib/i18n/server";
import NewsBody, { VideoEmbed, firstVideoId, withoutFirstVideo } from "@/components/NewsBody";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { fmtDate as fmtDateBase } from "@/lib/labels";
import ShareButtons from "./ShareButtons";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const en = (await getT()).lang === "en";
  let a: any = null;
  try {
    a = await db.news.findUnique({ where: { slug } });
  } catch (err) {
    console.error("NewsArticle metadata error:", err);
  }
  if (!a) return { title: (await getT())("სიახლე") };
  const title: string = en && a.titleEn ? a.titleEn : a.title;
  const text: string = en && a.bodyEn ? a.bodyEn : a.body;
  const plain = text.replace(/\[\[\/?(?:quote|results)[^\]]*\]\]/g, "");
  const desc: string = en && a.bodyEn ? plain.slice(0, 160) : a.excerpt ?? plain.slice(0, 160);
  return {
    title,
    description: desc,
    alternates: { canonical: `/news/${slug}` },
    openGraph: {
      title,
      description: desc,
      type: "article",
      url: `/news/${slug}`,
      publishedTime: a.publishedAt ? new Date(a.publishedAt).toISOString() : undefined,
      siteName: "GNDSF",
      locale: en ? "en_GB" : "ka_GE",
      images: a.coverUrl ? [{ url: a.coverUrl, width: 1200, height: 630, alt: title }] : [{ url: "/brand/logo.png" }],
    },
    twitter: { card: a.coverUrl ? "summary_large_image" : "summary", title, images: a.coverUrl ? [a.coverUrl] : undefined },
  };
}

export default async function NewsArticle({ params }: { params: Promise<{ slug: string }> }) {
  const t = await getT();
  const fmtDate = (d: Date) => fmtDateBase(d, t.lang);
  const { slug } = await params;
  let article: any = null;
  try {
    article = await db.news.findUnique({ where: { slug } });
  } catch (err) {
    console.error("NewsArticle DB error:", err);
  }
  if (!article || !article.publishedAt) notFound();
  const en = t.lang === "en";
  const title: string = en && article.titleEn ? article.titleEn : article.title;
  const fullBody: string = en && article.bodyEn ? article.bodyEn : article.body;
  // An article with a video shows that video at the top in place of the cover photo.
  const videoId = firstVideoId(fullBody);
  const body = videoId ? withoutFirstVideo(fullBody) : fullBody;
  return (
    <article className="mx-auto max-w-3xl px-4 pb-20 pt-12">
      <div className="text-[12px] font-bold uppercase tracking-widest text-[#B83A14]">{fmtDate(article.publishedAt)}</div>
      <h1 className="mt-2 text-[21px] font-bold leading-snug md:text-[26px]">{title}</h1>
      {videoId ? (
        <div className="mt-5">
          <VideoEmbed id={videoId} />
        </div>
      ) : article.coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <div className="relative mt-5 aspect-[16/9] w-full overflow-hidden bg-gray-50">
          <img src={article.coverUrl} alt={title} className="absolute inset-0 h-full w-full object-cover object-[50%_62%]" />
        </div>
      )}
      <div className="mt-6">
        <NewsBody text={body} />
      </div>
      <ShareButtons url={`https://gndsf.ge/news/${article.slug}`} title={title} />
    </article>
  );
}
