import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { TeamForm } from "@/components/admin/ContentForms";
import { TeamCrest } from "@/components/matches/TeamCrest";
import { deleteTeam } from "@/app/admin-console/content-actions";
import { requireAdmin } from "@/lib/admin/auth";
import { getCatalog, listTeamsWithUsage } from "@/lib/admin/data";

export const metadata = { title: "الفرق" };

export default async function TeamsPage({ searchParams }: { searchParams: Promise<{ league?: string; q?: string }> }) {
  const { basePath } = await requireAdmin();
  const params = await searchParams;
  const q = params.q?.slice(0, 50);
  const [{ leagues }, teams] = await Promise.all([getCatalog(), listTeamsWithUsage(params.league, q)]);
  const leagueName = new Map(leagues.map((l) => [l.id, l.name]));

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">الفرق ({teams.length})</h1>

      <details className="group rounded-card border border-border bg-surface">
        <summary className="flex cursor-pointer list-none items-center justify-between p-4 font-bold">
          ＋ فريق جديد
          <span className="text-muted transition group-open:rotate-180">⌄</span>
        </summary>
        <div className="border-t border-border p-4">
          <TeamForm leagues={leagues} />
        </div>
      </details>

      <form role="search" action={`${basePath}/teams`} className="flex flex-wrap gap-2">
        <select name="league" defaultValue={params.league ?? ""} aria-label="تصفية حسب البطولة" className="rounded-full border border-border bg-surface px-4 py-2 text-sm">
          <option value="">كل البطولات</option>
          <option value="none">بدون بطولة</option>
          {leagues.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <input name="q" defaultValue={q} placeholder="ابحث باسم الفريق…" aria-label="بحث" className="min-w-48 flex-1 rounded-full border border-border bg-surface px-4 py-2 text-sm outline-none focus:border-brand" />
        <button type="submit" className="rounded-full bg-surface-2 px-4 py-2 text-sm font-semibold ring-1 ring-border">
          تصفية
        </button>
      </form>

      <ul className="divide-y divide-border rounded-card border border-border bg-surface">
        {teams.map((t) => (
          <li key={t.id}>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5 text-sm">
                <TeamCrest team={t} size={26} />
                <span className="font-semibold">{t.name}</span>
                <span dir="ltr" className="text-xs text-muted">{t.short_name}</span>
                <span className="ms-auto text-xs text-muted">
                  {t.league_id ? leagueName.get(t.league_id) : "بدون بطولة"} · {t.matches_count} مباراة
                </span>
              </summary>
              <div className="space-y-4 border-t border-border bg-bg/40 p-4">
                <TeamForm team={t} leagues={leagues} />
                <div className="border-t border-border pt-4">
                  {t.matches_count > 0 ? (
                    <p className="text-xs text-muted">
                      لا يمكن حذف الفريق لأنه مرتبط بـ {t.matches_count} مباراة — احذف مبارياته أولاً أو أبقِه.
                    </p>
                  ) : (
                    <ConfirmDelete action={deleteTeam} id={t.id} label={t.name} warning="سيُحذف الفريق وصفّه في جداول الترتيب اليدوية." />
                  )}
                </div>
              </div>
            </details>
          </li>
        ))}
        {teams.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted">لا توجد فرق مطابقة.</li>}
      </ul>
    </div>
  );
}
