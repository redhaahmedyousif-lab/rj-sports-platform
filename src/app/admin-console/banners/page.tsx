import { AdPlacementForm } from "@/components/admin/AdPlacementForm";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { BannerForm } from "@/components/admin/ContentForms";
import { deleteBanner } from "@/app/admin-console/content-actions";
import { requireAdmin } from "@/lib/admin/auth";
import { BANNER_SLOT_LABEL } from "@/lib/admin/content-validation";
import { listAdPlacements, listAdminBanners } from "@/lib/admin/data";
import { isoToZonedInput } from "@/lib/utils/zoned-time";

export const metadata = { title: "الإعلانات" };

function stateOf(b: { is_active: boolean; starts_at: string | null; ends_at: string | null }, now: number) {
  if (!b.is_active) return { text: "متوقف", cls: "bg-surface-2 text-muted" };
  if (b.starts_at && Date.parse(b.starts_at) > now) return { text: "مجدول", cls: "bg-gold/15 text-gold" };
  if (b.ends_at && Date.parse(b.ends_at) <= now) return { text: "منتهٍ", cls: "bg-surface-2 text-muted" };
  return { text: "يعمل", cls: "bg-brand/15 text-brand" };
}

export default async function BannersPage() {
  await requireAdmin();
  const [banners, placements] = await Promise.all([listAdminBanners(), listAdPlacements()]);
  const adsenseReady = Boolean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT);
  const now = Date.now();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">الإعلانات والبانرات</h1>
        <p className="mt-1 text-sm text-muted">
          تظهر للزوار والمستخدمين المجانيين فقط (تُخفى للمشتركين). عند وجود أكثر من إعلان في نفس المكان يظهر الأقل أولوية. إذا لا يوجد إعلان فعّال تظهر المساحة الافتراضية «أزل الإعلانات».
        </p>
      </div>

      {placements && placements.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-extrabold">أماكن الإعلانات</h2>
          <p className="text-xs text-muted">
            لكل مكان: بانرات اللوحة (أدناه)، أو وحدة Google AdSense، أو إيقاف. الحجم محجوز مسبقاً فلا تقفز الصفحة. قواعد «عدم الإزعاج» تبقى مطبّقة في صفحة المباراة.
          </p>
          <div className="divide-y divide-border rounded-card border border-border bg-surface">
            {[...placements]
              .sort((a, b) => Object.keys(BANNER_SLOT_LABEL).indexOf(a.slot) - Object.keys(BANNER_SLOT_LABEL).indexOf(b.slot))
              .map((p) => (
                <AdPlacementForm key={p.slot} placement={p} label={BANNER_SLOT_LABEL[p.slot]} adsenseReady={adsenseReady} />
              ))}
          </div>
        </section>
      )}

      <details className="group rounded-card border border-border bg-surface">
        <summary className="flex cursor-pointer list-none items-center justify-between p-4 font-bold">
          ＋ إعلان جديد
          <span className="text-muted transition group-open:rotate-180">⌄</span>
        </summary>
        <div className="border-t border-border p-4">
          <BannerForm />
        </div>
      </details>

      <ul className="space-y-2">
        {banners.map((b) => {
          const s = stateOf(b, now);
          return (
            <li key={b.id} className="rounded-card border border-border bg-surface">
              <details className="group">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-4 py-3 text-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element -- روابط خارجية من أي نطاق */}
                  <img src={b.image_url} alt="" className="h-10 w-24 rounded object-cover ring-1 ring-border" loading="lazy" />
                  <span className="font-semibold">{b.title}</span>
                  <span className="text-xs text-muted">{BANNER_SLOT_LABEL[b.slot]} · أولوية {b.priority}</span>
                  <span className={`ms-auto rounded-full px-2.5 py-0.5 text-xs font-bold ${s.cls}`}>{s.text}</span>
                </summary>
                <div className="space-y-4 border-t border-border p-4">
                  <BannerForm
                    banner={b}
                    toLocal={{
                      starts: b.starts_at ? isoToZonedInput(b.starts_at) : undefined,
                      ends: b.ends_at ? isoToZonedInput(b.ends_at) : undefined,
                    }}
                  />
                  <div className="border-t border-border pt-4">
                    <ConfirmDelete action={deleteBanner} id={b.id} label={b.title} />
                  </div>
                </div>
              </details>
            </li>
          );
        })}
        {banners.length === 0 && <li className="rounded-card border border-dashed border-border px-4 py-10 text-center text-sm text-muted">لا توجد إعلانات بعد.</li>}
      </ul>
    </div>
  );
}
