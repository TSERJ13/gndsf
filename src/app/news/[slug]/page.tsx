import { getT } from "@/lib/i18n/server";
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
  const desc: string = en && a.bodyEn ? text.slice(0, 160) : a.excerpt ?? text.slice(0, 160);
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
  const body: string = en && article.bodyEn ? article.bodyEn : article.body;
  const excerpt: string | null = en && article.bodyEn ? null : article.excerpt;
  return (
    <article className="mx-auto max-w-3xl px-4 pb-20 pt-12">
      <div className="text-[12px] font-bold uppercase tracking-widest text-[#B83A14]">{fmtDate(article.publishedAt)}</div>
      <h1 className="mt-3 text-3xl font-bold leading-tight">{title}</h1>
      {excerpt && !body.trimStart().startsWith(excerpt.trim()) && (
        <p className="mt-4 text-lg text-smoke">{excerpt}</p>
      )}
      {article.coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <div className="relative mt-8 aspect-[16/9] w-full overflow-hidden bg-gray-50">
          <img src={article.coverUrl} alt={title} className="absolute inset-0 h-full w-full object-cover object-[50%_62%]" />
        </div>
      )}
      <div className="mt-8 whitespace-pre-line leading-relaxed">{body}</div>
      <ShareButtons url={`https://gndsf.ge/news/${article.slug}`} title={title} />
    </article>
  );
}
