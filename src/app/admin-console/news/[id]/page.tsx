import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { NewsForm } from "@/components/admin/NewsForm";
import { deleteNews } from "@/app/admin-console/content-actions";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminNews, getCatalog } from "@/lib/admin/data";
import { isoToZonedInput } from "@/lib/utils/zoned-time";
import { getNewsMatchOptions } from "../match-options";

export const metadata = { title: "تعديل خبر" };

export default async function EditNewsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { basePath } = await requireAdmin();
  const [{ id }, { created }] = await Promise.all([params, searchParams]);
  const [news, { leagues }, matches] = await Promise.all([getAdminNews(id), getCatalog(), getNewsMatchOptions()]);
  if (!news) notFound();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`${basePath}/news`} className="text-xs text-muted hover:text-fg">← الأخبار</Link>
          <h1 className="text-2xl font-extrabold">تعديل خبر</h1>
        </div>
        <Link href={`/news/${encodeURIComponent(news.slug)}`} target="_blank" className="rounded-btn bg-surface-2 px-3 py-2 text-sm font-semibold ring-1 ring-border hover:bg-border">
          عرض في الموقع ↗
        </Link>
      </div>
      {created && <p role="status" className="rounded-btn bg-brand/10 px-4 py-2 text-sm text-brand ring-1 ring-brand/30">تم إنشاء الخبر ✓</p>}
      <div className="rounded-card border border-border bg-surface p-5">
        <NewsForm news={news} leagues={leagues} matches={matches} publishedLocal={news.published_at ? isoToZonedInput(news.published_at) : undefined} />
      </div>
      <div className="rounded-card border border-live/30 p-5">
        <h2 className="mb-3 font-bold text-live">منطقة الخطر</h2>
        <ConfirmDelete action={deleteNews} id={news.id} label={news.title} extra={{ redirect: "1" }} warning="حذف الخبر نهائي ولا يمكن التراجع." />
      </div>
    </div>
  );
}
