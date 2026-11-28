import { PromoteAdminForm, RevokeAdminButton } from "@/components/admin/AdminsManager";
import { requireAdmin } from "@/lib/admin/auth";
import { listAdmins } from "@/lib/admin/data";
import { APP_TIMEZONE } from "@/lib/utils/date";

export const metadata = { title: "المشرفون" };

const fmt = new Intl.DateTimeFormat("ar-u-nu-latn", { timeZone: APP_TIMEZONE, dateStyle: "medium", timeStyle: "short" });

/**
 * المشرفون: الإضافة والسحب لمالك المنصة وحده (مفروض في قاعدة البيانات: set_user_role / is_owner).
 * باقي المشرفين يرون القائمة للاطلاع فقط.
 */
export default async function AdminsPage() {
  const { profile } = await requireAdmin();
  const admins = await listAdmins();
  const isOwner = admins.some((a) => a.id === profile?.id && a.is_owner);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">المشرفون ({admins.length})</h1>
        <p className="mt-1 text-sm text-muted">
          للمشرف صلاحيات كاملة على المباريات والبث والمحتوى والإعلانات. إضافة المشرفين وسحبهم لمالك المنصة فقط.
        </p>
      </div>

      {isOwner ? (
        <section className="rounded-card border border-border bg-surface p-5">
          <h2 className="mb-3 text-lg font-extrabold">مشرف جديد</h2>
          <PromoteAdminForm />
        </section>
      ) : (
        <p className="rounded-card border border-border bg-surface px-4 py-3 text-sm text-body">
          هذه القائمة للاطلاع. لإضافة مشرف أو سحب صلاحية تواصل مع مالك المنصة.
        </p>
      )}

      <ul className="divide-y divide-border rounded-card border border-border bg-surface">
        {admins.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-full bg-bg font-display text-sm font-bold text-fg uppercase ring-1 ${
                a.is_owner ? "ring-gold/70" : "ring-brand/50"
              }`}
            >
              {a.email.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 truncate font-semibold text-fg">
                <span dir="ltr" className="truncate">
                  {a.email}
                </span>
                {a.is_owner && <span className="rounded-badge bg-gold px-1.5 py-0.5 text-[10px] font-extrabold text-gold-fg">المالك</span>}
              </p>
              <p className="text-xs text-muted">
                {a.full_name && `${a.full_name} · `}
                آخر دخول: <span className="num">{a.last_sign_in_at ? fmt.format(new Date(a.last_sign_in_at)) : "—"}</span>
              </p>
            </div>
            {isOwner && !a.is_owner && <RevokeAdminButton email={a.email} isSelf={false} />}
            {a.id === profile?.id && <span className="text-xs text-muted">أنت</span>}
          </li>
        ))}
      </ul>

      <p className="text-xs text-muted">ننصح بتفعيل المصادقة الثنائية (MFA) لكل حسابات المشرفين.</p>
    </div>
  );
}
