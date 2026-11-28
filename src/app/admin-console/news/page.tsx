import Link from "next/link";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { deleteNews } from "@/app/admin-console/content-actions";
import { requireAdmin } from "@/lib/admin/auth";
import { listAdminNews } from "@/lib/admin/data";
import { APP_TIMEZONE } from "@/lib/utils/date";

export const metadata = { title: "الأخبار" };

const fmt = new Intl.DateTimeFormat("ar-u-nu-latn", { timeZone: APP_TIMEZONE, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

export default async function NewsAdminPage({ searchParams }: { searchParams: Promise<{ q?: string; deleted?: string }> }) {
  const { basePath } = await requireAdmin();
  const params = await searchParams;
  const q = params.q?.slice(0, 50);
  const news = await listAdminNews(q);
  const now = Date.now();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">الأخبار ({news.length})</h1>
        <Link href={`${basePath}/news/new`} className="rounded-btn bg-brand px-4 py-2 text-sm font-bold text-brand-fg">
          + خبر جديد
        </Link>
      </div>
      {params.deleted && <p role="status" className="rounded-btn bg-brand/10 px-4 py-2 text-sm text-brand ring-1 ring-brand/30">تم حذف الخبر.</p>}

      <form role="search" action={`${basePath}/news`}>
        <input name="q" defaultValue={q} placeholder="ابحث في العناوين…" aria-label="بحث" className="w-full rounded-full border border-border bg-surface px-4 py-2 text-sm outline-none focus:border-brand" />
      </form>

      <ul className="divide-y divide-border rounded-card border border-border bg-surface">
        {news.map((n) => {
          const scheduled = n.is_published && n.published_at && Date.parse(n.published_at) > now;
          return (
            <li key={n.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {n.is_pinned && <span title="مثبّت">📌 </span>}
                  {n.title}
                </p>
                <p className="text-xs text-muted">
                  {n.published_at ? fmt.format(new Date(n.published_at)) : "—"}
                  {n.league && ` · ${n.league.name}`}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  !n.is_published ? "bg-surface-2 text-muted" : scheduled ? "bg-gold/15 text-gold" : "bg-brand/15 text-brand"
                }`}
              >
                {!n.is_published ? "مسودة" : scheduled ? "مجدول" : "منشور"}
              </span>
              <Link href={`${basePath}/news/${n.id}`} className="rounded-btn bg-surface-2 px-3 py-1.5 text-xs font-bold ring-1 ring-border hover:bg-border">
                تعديل
              </Link>
              {n.is_published && !scheduled && (
                <Link href={`/news/${encodeURIComponent(n.slug)}`} target="_blank" className="text-xs text-muted hover:text-fg">
                  عرض ↗
                </Link>
              )}
              <ConfirmDelete action={deleteNews} id={n.id} label={n.title} compact />
            </li>
          );
        })}
        {news.length === 0 && <li className="px-4 py-10 text-center text-muted">لا توجد أخبار بعد.</li>}
      </ul>
    </div>
  );
}
