import Link from "next/link";
import type { NewsWithLeague } from "@/types/database";
import { timeAgoAr as timeAgo } from "@/lib/utils/time-ago";

/** دقائق القراءة التقريبية (≈ 200 كلمة/دقيقة) */
function readMinutes(body: string | null) {
  const words = (body ?? "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/**
 * بطاقة الخبر (دليل الهوية — 07): مكانها الصفحة الرئيسية وصفحة المباراة، ولا تظهر فوق البث إطلاقاً.
 * الهيكل: صورة ← البطولة ← العنوان ← الملخص ← الوقت ودقائق القراءة + «اقرأ الخبر».
 */
export function NewsCard({ news, compact = false }: { news: NewsWithLeague; compact?: boolean }) {
  const href = `/news/${encodeURIComponent(news.slug)}`;
  if (compact) {
    return (
      <Link href={href} className="block rounded-btn px-3 py-2.5 transition hover:bg-surface-2">
        <p className="line-clamp-2 font-semibold text-fg">{news.title}</p>
        <p className="mt-1 text-xs text-muted">
          {news.league?.name && `${news.league.name} · `}
          {news.published_at && timeAgo(news.published_at)}
        </p>
      </Link>
    );
  }
  return (
    <article className="group flex flex-col overflow-hidden rounded-card border border-border bg-surface transition hover:border-brand/40">
      <Link href={href} className="flex flex-1 flex-col">
        {news.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- صور الأخبار من مصادر متعددة
          <img src={news.image_url} alt="" loading="lazy" className="aspect-video w-full object-cover" />
        ) : (
          <div
            aria-hidden
            className="aspect-video w-full bg-bg bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%20320%20180%22%20fill=%22none%22%20stroke=%22%23ffffff%22%20stroke-opacity=%220.08%22%20stroke-width=%221.5%22%3E%3Crect%20x=%2212%22%20y=%2212%22%20width=%22296%22%20height=%22156%22/%3E%3Cpath%20d=%22M160%2012v156%22/%3E%3Ccircle%20cx=%22160%22%20cy=%2290%22%20r=%2226%22/%3E%3Crect%20x=%2212%22%20y=%2252%22%20width=%2240%22%20height=%2276%22/%3E%3Crect%20x=%22268%22%20y=%2252%22%20width=%2240%22%20height=%2276%22/%3E%3C/svg%3E')] bg-cover"
          />
        )}
        <div className="flex flex-1 flex-col gap-2 p-5">
          <p className="text-xs text-muted">
            {news.is_pinned && <span className="me-1.5 rounded-badge bg-brand px-1.5 py-0.5 font-bold text-brand-fg">مثبّت</span>}
            {news.league?.name}
          </p>
          <h2 className="line-clamp-2 text-lg leading-snug font-extrabold group-hover:text-brand">{news.title}</h2>
          {news.excerpt && <p className="line-clamp-2 text-sm text-body">{news.excerpt}</p>}
          <div className="mt-auto flex items-center justify-between border-t border-border pt-3 text-xs">
            <span className="text-muted">
              {news.published_at && timeAgo(news.published_at)} · <span className="num">{readMinutes(news.body)}</span> دقائق قراءة
            </span>
            <span className="font-bold text-brand">اقرأ الخبر</span>
          </div>
        </div>
      </Link>
    </article>
  );
}
