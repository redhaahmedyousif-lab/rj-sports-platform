import Link from "next/link";
import { RealtimeRefresh } from "@/components/admin/RealtimeRefresh";
import { requireAdmin } from "@/lib/admin/auth";
import { listSubscriptions } from "@/lib/admin/data";
import { APP_TIMEZONE } from "@/lib/utils/date";

export const metadata = { title: "الاشتراكات" };

const STATUS: Record<string, { text: string; cls: string }> = {
  active: { text: "فعّال", cls: "bg-brand/15 text-brand" },
  trialing: { text: "تجريبي", cls: "bg-info/15 text-info-text" },
  past_due: { text: "متأخر الدفع", cls: "bg-live/15 text-live-text" },
  paused: { text: "موقوف", cls: "bg-surface-2 text-body" },
  canceled: { text: "ملغى", cls: "bg-surface-2 text-muted" },
};

const fmt = new Intl.DateTimeFormat("ar-u-nu-latn", { timeZone: APP_TIMEZONE, dateStyle: "medium" });

/** الاشتراكات — قراءة فقط. التحصيل والاسترداد والإلغاء من لوحة Paddle (مصدر الحقيقة عبر Webhook) */
export default async function SubscriptionsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { basePath } = await requireAdmin();
  const { status } = await searchParams;
  const all = await listSubscriptions();
  const rows = status ? all.filter((r) => r.status === status) : all;
  const count = (s: string) => all.filter((r) => r.status === s).length;
  const active = count("active") + count("trialing");
  const filters: [string, string][] = [["", "الكل"], ...Object.entries(STATUS).map(([k, v]) => [k, v.text] as [string, string])];

  return (
    <div className="space-y-5">
      <RealtimeRefresh tables={["subscriptions"]} />
      <div>
        <h1 className="text-2xl font-extrabold">اشتراكات plus</h1>
        <p className="mt-1 text-sm text-muted">للعرض والمتابعة. التحصيل والاسترداد والإلغاء تتم من لوحة Paddle، وتصل هنا تلقائياً عبر Webhook.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="فعّالة الآن" value={active} accent="text-gold" />
        <Stat label="إيراد شهري تقديري" value={`${(active * 1.99).toFixed(2)}$`} />
        <Stat label="متأخرة الدفع" value={count("past_due")} accent={count("past_due") ? "text-live-text" : ""} />
        <Stat label="إلغاء مجدول" value={all.filter((r) => r.cancel_at_period_end && r.status === "active").length} />
      </div>

      <nav aria-label="تصفية" className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {filters.map(([k, label]) => (
          <Link
            key={k || "all"}
            href={k ? `${basePath}/subscriptions?status=${k}` : `${basePath}/subscriptions`}
            aria-current={(status ?? "") === k ? "page" : undefined}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ring-1 ${
              (status ?? "") === k ? "bg-info/15 text-info-text ring-info/40" : "text-muted ring-border hover:text-fg"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="overflow-x-auto rounded-card border border-border bg-surface">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted">
              <th scope="col" className="px-4 py-3 text-start font-semibold">المشترك</th>
              <th scope="col" className="px-4 py-3 font-semibold">الحالة</th>
              <th scope="col" className="px-4 py-3 font-semibold">تنتهي الفترة</th>
              <th scope="col" className="px-4 py-3 font-semibold">منذ</th>
              <th scope="col" className="px-4 py-3 text-start font-semibold">معرّف Paddle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => {
              const s = STATUS[r.status] ?? STATUS.canceled;
              return (
                <tr key={r.id} className="hover:bg-surface-2/50">
                  <td className="px-4 py-3">
                    <span className="font-semibold text-fg">{r.profile?.full_name || "—"}</span>
                    <span className="block text-[11px] text-muted" dir="ltr">
                      {r.user_id.slice(0, 8)}…
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${s.cls}`}>{s.text}</span>
                    {r.cancel_at_period_end && r.status === "active" && <span className="mt-1 block text-[10px] text-muted">يُلغى بنهاية الفترة</span>}
                  </td>
                  <td className="num px-4 py-3 text-center text-xs text-body">{r.current_period_end ? fmt.format(new Date(r.current_period_end)) : "—"}</td>
                  <td className="num px-4 py-3 text-center text-xs text-muted">{fmt.format(new Date(r.created_at))}</td>
                  <td className="px-4 py-3 text-xs text-muted" dir="ltr">
                    {r.id}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-muted">
                  لا اشتراكات بعد.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ label, value, accent = "" }: { label: string; value: number | string; accent?: string }) {
  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={`num mt-1 text-3xl font-extrabold text-fg ${accent}`}>{value}</p>
    </div>
  );
}
