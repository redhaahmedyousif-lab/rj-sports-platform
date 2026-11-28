import Link from "next/link";
import { LiveControl } from "@/components/admin/LiveControl";
import { RealtimeRefresh } from "@/components/admin/RealtimeRefresh";
import { ServerQuickStatus } from "@/components/admin/ServerQuickStatus";
import { requireAdmin } from "@/lib/admin/auth";
import { listLiveDesk } from "@/lib/admin/data";
import { formatKickoffTime } from "@/lib/utils/date";

export const metadata = { title: "غرفة المباشر" };

/**
 * غرفة المباشر: كل المباريات الجارية والقريبة في شاشة واحدة —
 * الحالة، الدقيقة، النتيجة (±1) وحالة السيرفرات بنقرة، بدون التنقل بين الصفحات.
 */
export default async function LiveDeskPage() {
  const { basePath } = await requireAdmin();
  const matches = await listLiveDesk();

  return (
    <div className="space-y-5">
      <RealtimeRefresh tables={["matches", "stream_servers"]} fallbackMs={15_000} />
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold">
          <span className="live-dot" aria-hidden /> غرفة المباشر
        </h1>
        <p className="mt-1 text-sm text-muted">المباريات الجارية وما ينطلق خلال 3 ساعات. كل نقرة تصل للمشاهدين فوراً.</p>
      </div>

      {matches.length === 0 && (
        <p className="rounded-card border border-dashed border-border px-4 py-14 text-center text-muted">لا مباريات جارية أو قريبة الآن.</p>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        {matches.map((m) => (
          <article key={m.id} className="space-y-3">
            <header className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span>
                {m.league.name}
                {m.round && ` · ${m.round}`} · <span className="num">{formatKickoffTime(m.kickoff_at)}</span>
              </span>
              <Link href={`${basePath}/matches/${m.id}`} className="font-semibold text-info-text hover:underline">
                الأحداث والإحصائيات
              </Link>
            </header>
            <LiveControl
              matchId={m.id}
              status={m.status}
              minute={m.minute}
              homeScore={m.home_score}
              awayScore={m.away_score}
              homeName={m.home_team.name}
              awayName={m.away_team.name}
            />
            <ServerQuickStatus servers={m.servers} manageHref={`${basePath}/matches/${m.id}`} />
          </article>
        ))}
      </div>
    </div>
  );
}
