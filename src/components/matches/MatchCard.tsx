import Link from "next/link";
import type { MatchWithRelations } from "@/types/database";
import { formatKickoffTime } from "@/lib/utils/date";
import { hasStarted, hasStream, isLive } from "@/lib/utils/match";
import { PlayLine } from "@/components/ui/line-icons";
import { MatchStatusBadge } from "./MatchStatusBadge";
import { TeamCrest } from "./TeamCrest";

/** صف مباراة في القوائم: الحالة — المضيف — النتيجة/الموعد — الضيف — البث */
export function MatchCard({ match }: { match: MatchWithRelations }) {
  const live = isLive(match.status);
  const started = hasStarted(match.status);
  const homeWin = match.status === "finished" && match.home_score > match.away_score;
  const awayWin = match.status === "finished" && match.away_score > match.home_score;
  const streamable = hasStream(match);

  return (
    <Link
      href={`/match/${match.id}`}
      className="group grid grid-cols-[2.75rem_1fr_auto_1fr_1.75rem] items-center gap-1.5 px-2 py-2.5 transition hover:bg-surface-2 sm:grid-cols-[3.25rem_1fr_auto_1fr_2rem] sm:gap-2.5 sm:px-4"
    >
      <div className="flex justify-center">
        <MatchStatusBadge match={match} />
      </div>

      <div className={`flex min-w-0 items-center justify-end gap-2 text-end ${awayWin ? "opacity-60" : ""}`}>
        <span className="line-clamp-2 font-display text-xs font-bold text-fg sm:text-sm">{match.home_team.name}</span>
        <TeamCrest team={match.home_team} size={26} />
      </div>

      <div
        dir="ltr"
        className={`num min-w-15 rounded-badge px-2 py-1 text-center text-base font-extrabold sm:min-w-17 ${
          live ? "bg-live/12 text-fg" : started ? "bg-surface-2 text-fg" : "text-body"
        }`}
      >
        {started ? `${match.away_score} : ${match.home_score}` : formatKickoffTime(match.kickoff_at)}
      </div>

      <div className={`flex min-w-0 items-center gap-2 ${homeWin ? "opacity-60" : ""}`}>
        <TeamCrest team={match.away_team} size={26} />
        <span className="line-clamp-2 font-display text-xs font-bold text-fg sm:text-sm">{match.away_team.name}</span>
      </div>

      <div className="flex justify-center">
        {streamable && (
          <span
            title={live ? "شاهد الآن" : "البث متاح عند الانطلاق"}
            className={`grid size-7 place-items-center rounded-full ${live ? "bg-brand text-brand-fg" : "text-muted ring-1 ring-border"}`}
          >
            <PlayLine size={12} fill="currentColor" />
          </span>
        )}
      </div>
    </Link>
  );
}
