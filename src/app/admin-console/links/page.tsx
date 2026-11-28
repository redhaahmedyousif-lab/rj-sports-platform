import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { LinkForm } from "@/components/admin/LinkForm";
import { deleteLink } from "@/app/admin-console/content-actions";
import { requireAdmin } from "@/lib/admin/auth";
import { LINK_PLACEMENT_LABEL, LINK_PLATFORM_LABEL } from "@/lib/admin/content-validation";
import { listAdminLinks } from "@/lib/admin/data";
import { LINK_PLACEMENTS } from "@/types/database";

export const metadata = { title: "القنوات والشركاء" };

/**
 * روابط القنوات والشركاء (للمالك والمشرفين): تظهر تلقائياً في الرئيسية والتذييل والهيدر.
 * بدون روابط في القاعدة تُستخدم روابط متغيرات البيئة NEXT_PUBLIC_SOCIAL_* كقيم افتراضية.
 */
export default async function LinksPage() {
  await requireAdmin();
  const links = await listAdminLinks();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">القنوات والشركاء</h1>
        <p className="mt-1 text-sm text-muted">
          روابط تليجرام وحسابات التواصل والشركاء. تظهر فوراً في أماكنها. ما دامت القائمة فارغة تُعرض القيم الافتراضية من إعدادات النشر.
        </p>
      </div>

      {links === null ? (
        <p className="rounded-card border border-gold/40 bg-surface px-4 py-3 text-sm text-body">
          جدول الروابط غير موجود بعد — طبّق migration ‎<span dir="ltr">0010_links_sync_ads.sql</span> أولاً.
        </p>
      ) : (
        <>
          <details className="group rounded-card border border-border bg-surface" open={links.length === 0}>
            <summary className="flex cursor-pointer list-none items-center justify-between p-4 font-bold">
              ＋ رابط جديد
              <span className="text-muted transition group-open:rotate-180">⌄</span>
            </summary>
            <div className="border-t border-border p-4">
              <LinkForm />
            </div>
          </details>

          {LINK_PLACEMENTS.map((placement) => {
            const items = links.filter((l) => l.placement === placement);
            if (items.length === 0) return null;
            return (
              <section key={placement} className="space-y-2">
                <h2 className="text-sm font-bold text-muted">{LINK_PLACEMENT_LABEL[placement]}</h2>
                <ul className="divide-y divide-border rounded-card border border-border bg-surface">
                  {items.map((l) => (
                    <li key={l.id}>
                      <details className="group">
                        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-4 py-3 text-sm">
                          <span className="rounded-badge bg-surface-2 px-2 py-0.5 text-xs font-bold text-body">{LINK_PLATFORM_LABEL[l.platform]}</span>
                          <span className="font-semibold text-fg">{l.label}</span>
                          <span className="min-w-0 flex-1 truncate text-xs text-muted" dir="ltr">
                            {l.url}
                          </span>
                          {!l.is_active && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">مخفي</span>}
                        </summary>
                        <div className="space-y-4 border-t border-border p-4">
                          <LinkForm link={l} />
                          <ConfirmDelete action={deleteLink} id={l.id} label={l.label} compact />
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
