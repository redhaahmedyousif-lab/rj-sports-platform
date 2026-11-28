import Link from "next/link";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { LeagueForm } from "@/components/admin/ContentForms";
import { deleteLeague } from "@/app/admin-console/content-actions";
import { requireAdmin } from "@/lib/admin/auth";
import { LEAGUE_KIND_LABEL } from "@/lib/admin/content-validation";
import { listLeaguesWithCounts } from "@/lib/admin/data";

export const metadata = { title: "البطولات" };

export default async function LeaguesAdminPage() {
  const { basePath } = await requireAdmin();
  const leagues = await listLeaguesWithCounts();

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">البطولات ({leagues.length})</h1>

      <details className="group rounded-card border border-border bg-surface">
        <summary className="flex cursor-pointer list-none items-center justify-between p-4 font-bold">
          ＋ بطولة جديدة
          <span className="text-muted transition group-open:rotate-180">⌄</span>
        </summary>
        <div className="border-t border-border p-4">
          <LeagueForm />
        </div>
      </details>

      <ul className="space-y-2">
        {leagues.map((l) => (
          <li key={l.id} className="rounded-card border border-border bg-surface">
            <details className="group">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                <span className="font-bold">{l.name}</span>
                {!l.is_active && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">معطّلة</span>}
                <span className="text-xs text-muted">
                  {[l.country, l.kind ? LEAGUE_KIND_LABEL[l.kind] : null, l.season, `أولوية ${l.priority}`].filter(Boolean).join(" · ")}
                </span>
                <span className="ms-auto flex gap-3 text-xs text-muted">
                  <Link href={`${basePath}/matches?filter=all&league=${l.id}`} className="hover:text-fg">
                    {l.matches_count} مباراة
                  </Link>
                  <Link href={`${basePath}/teams?league=${l.id}`} className="hover:text-fg">
                    {l.teams_count} فريق
                  </Link>
                  <Link href={`${basePath}/standings?league=${l.id}`} className="hover:text-fg">
                    الترتيب
                  </Link>
                </span>
              </summary>
              <div className="space-y-4 border-t border-border p-4">
                <LeagueForm league={l} />
                <div className="border-t border-border pt-4">
                  <ConfirmDelete
                    action={deleteLeague}
                    id={l.id}
                    label={l.name}
                    requireText={l.matches_count > 0 ? l.name : undefined}
                    warning={
                      l.matches_count > 0
                        ? `سيُحذف معها ${l.matches_count} مباراة بكل أحداثها وإحصائياتها، وجدول ترتيبها. الفرق والأخبار تبقى (تُفصل عن البطولة). لا يمكن التراجع.`
                        : "لا توجد مباريات مرتبطة. الفرق والأخبار المرتبطة تبقى وتُفصل عنها."
                    }
                  />
                </div>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
