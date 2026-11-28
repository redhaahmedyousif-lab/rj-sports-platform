import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BannerAd } from "@/components/ads/BannerAd";
import { NewsCard } from "@/components/news/NewsCard";
import { getNewsBySlug, listNews } from "@/lib/data/content";
import { isPremiumUser } from "@/lib/data/user";
import { pageOpenGraph } from "@/lib/brand";
import { APP_TIMEZONE } from "@/lib/utils/date";

type Props = { params: Promise<{ slug: string }> };

/** المسارات العربية تصل مُرمّزة (%D8%…) */
function decode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const news = await getNewsBySlug(decode((await params).slug));
  if (!news) return { title: "الخبر غير موجود" };
  const description = news.excerpt ?? news.body?.slice(0, 160) ?? "";
  const og = pageOpenGraph(news.title, description);
  return {
    title: news.title,
    description,
    ...og,
    openGraph: { ...og.openGraph, type: "article", ...(news.image_url ? { images: [news.image_url] } : {}) },
  };
}

const dateFmt = new Intl.DateTimeFormat("ar-u-nu-latn", { timeZone: APP_TIMEZONE, dateStyle: "long", timeStyle: "short" });

export default async function NewsArticlePage({ params }: Props) {
  const news = await getNewsBySlug(decode((await params).slug));
  if (!news) notFound();

  const [isPremium, related] = await Promise.all([
    isPremiumUser(),
    listNews({ leagueId: news.league_id ?? undefined, limit: 4 }),
  ]);
  const more = related.items.filter((n) => n.id !== news.id).slice(0, 3);
  // نص عادي: سطر فارغ = فقرة جديدة (لا HTML — لا خطر حقن)
  const paragraphs = (news.body ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <article className="min-w-0 space-y-5">
        <nav className="text-xs text-muted">
          <Link href="/news" className="hover:text-fg">
            الأخبار
          </Link>
          {news.league && (
            <>
              {" / "}
              <Link href={`/news?league=${news.league.slug ?? news.league.id}`} className="hover:text-fg">
                {news.league.name}
              </Link>
            </>
          )}
        </nav>

        <header className="space-y-2">
          <h1 className="text-2xl font-extrabold leading-snug sm:text-3xl">{news.title}</h1>
          <p className="text-sm text-muted">
            {news.published_at && <time dateTime={news.published_at}>{dateFmt.format(new Date(news.published_at))}</time>}
            {news.author_name && ` · ${news.author_name}`}
          </p>
        </header>

        {news.image_url && (
          // eslint-disable-next-line @next/next/no-img-element -- صور الأخبار من مصادر متعددة
          <img src={news.image_url} alt="" className="w-full rounded-card object-cover" />
        )}
        {news.excerpt && <p className="text-lg font-semibold text-fg/90">{news.excerpt}</p>}

        <div className="space-y-4 leading-loose">
          {paragraphs.map((p, i) => (
            <p key={i} className="whitespace-pre-line">
              {p}
            </p>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-border pt-4 text-sm">
          {news.match_id && (
            <Link href={`/match/${news.match_id}`} className="rounded-full bg-brand/15 px-4 py-1.5 font-bold text-brand ring-1 ring-brand/30">
              صفحة المباراة ←
            </Link>
          )}
          {news.league && (
            <Link href={`/leagues/${news.league.slug ?? news.league.id}`} className="rounded-full bg-surface px-4 py-1.5 ring-1 ring-border hover:bg-surface-2">
              {news.league.name}
            </Link>
          )}
        </div>
      </article>

      <aside className="space-y-4">
        <BannerAd slot="news" size="rectangle" hidden={isPremium} />
        {more.length > 0 && (
          <section className="rounded-card border border-border bg-surface p-2">
            <h2 className="px-3 py-2 text-sm font-bold">أخبار ذات صلة</h2>
            {more.map((n) => (
              <NewsCard key={n.id} news={n} compact />
            ))}
          </section>
        )}
      </aside>
    </div>
  );
}
