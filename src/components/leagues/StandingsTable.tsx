import { TeamCrest } from "@/components/matches/TeamCrest";
import type { StandingWithTeam } from "@/types/database";

/** جدول الترتيب — compact يُخفي الأعمدة التفصيلية (للشريط الجانبي) */
export function StandingsTable({ rows, compact = false }: { rows: StandingWithTeam[]; compact?: boolean }) {
  const cell = "px-2 py-2 text-center num";
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted">
            <th scope="col" className="w-8 px-2 py-2">#</th>
            <th scope="col" className="px-2 py-2 text-start">الفريق</th>
            <th scope="col" className={cell} title="لعب">ل</th>
            {!compact && (
              <>
                <th scope="col" className={cell} title="فاز">ف</th>
                <th scope="col" className={cell} title="تعادل">ت</th>
                <th scope="col" className={cell} title="خسر">خ</th>
                <th scope="col" className={`${cell} hidden sm:table-cell`} title="له:عليه">الأهداف</th>
              </>
            )}
            <th scope="col" className={cell} title="فارق الأهداف">±</th>
            <th scope="col" className={cell}>نقاط</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r) => {
            const gd = r.goals_for - r.goals_against;
            return (
              <tr key={r.team_id} className="hover:bg-surface-2/50">
                <td className="px-2 py-2 text-center text-xs font-bold text-muted">{r.position}</td>
                <td className="px-2 py-2">
                  <span className="flex items-center gap-2">
                    <TeamCrest team={r.team} size={20} />
                    <span className="truncate font-semibold">{r.team.name}</span>
                  </span>
                </td>
                <td className={cell}>{r.played}</td>
                {!compact && (
                  <>
                    <td className={cell}>{r.won}</td>
                    <td className={cell}>{r.drawn}</td>
                    <td className={cell}>{r.lost}</td>
                    <td className={`${cell} hidden sm:table-cell`} dir="ltr">
                      {r.goals_for}:{r.goals_against}
                    </td>
                  </>
                )}
                <td className={cell} dir="ltr">
                  {gd > 0 ? `+${gd}` : gd}
                </td>
                <td className={`${cell} font-extrabold`}>{r.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
