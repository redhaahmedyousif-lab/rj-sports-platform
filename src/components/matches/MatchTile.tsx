import Link from "next/link";
import type { MatchWithRelations, Team } from "@/types/database";
import { APP_TIMEZONE, formatKickoffTime } from "@/lib/utils/date";
import { matchServers, phaseLabel } from "@/lib/utils/match";
import { BellLine, PlayLine, TrophyLine } from "@/components/ui/line-icons";
import { Countdown } from "./Countdown";
import { ServerChips, StatusPill } from "./StatusPill";
import { TeamCrest } from "./TeamCrest";

/**
 * بطاقة المباراة الموحّدة (دليل الهوية — 06): «بطاقةٌ واحدة.. ثلاثة أزمنة».
 * الهيكل ثابت: البطولة ← الفريقان ← الحالة ← الإجراء، ويتغير فقط ما تحتاجه اللحظة:
 * نبضٌ للمباشر، عدٌّ تنازلي للمجدولة، وملخصٌ للمنتهية.
 */

const dateFmt = new Intl.DateTimeFormat("ar-u-nu-latn", { timeZone: APP_TIMEZONE, weekday: "long", day: "numeric", month: "long" });

export function MatchTile({ match, hero = false }: { match: MatchWithRelations; /** البطاقة الكبيرة أعلى الرئيسية */ hero?: boolean }) {
  const { status } = match;
  const live = status === "live" || status === "halftime" || status === "penalties";
  const finished = status === "finished";
  const servers = matchServers(match);
  const knockout = match.league.kind === "cup" || match.league.kind === "continental";
  const href = `/match/${match.id}`;

  return (
    // كشّاف واحد لكل شاشة (على الخلفية) — البطاقة عمقها بدرجة السطح وحدٍّ 1px فقط
    <article className={`relative flex flex-col gap-4 overflow-hidden border border-border bg-surface ${hero ? "rounded-panel p-6 sm:p-8" : "rounded-card p-5"}`}>
      {/* البطولة + الحالة */}
      <header className="flex items-center justify-between gap-3 text-xs">
        <Link href={`/leagues/${match.league.slug ?? match.league.id}`} className="flex min-w-0 items-center gap-1.5 text-muted hover:text-fg">
          {knockout && <TrophyLine size={14} className="shrink-0 text-gold" />}
          <span className="truncate">
            {match.league.name}
            {match.round && ` · ${match.round}`}
          </span>
        </Link>
        <StatusPill status={status} />
      </header>

      {/* الفريقان والنتيجة */}
      <Link href={href} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2" aria-label={`${match.home_team.name} ضد ${match.away_team.name}`}>
        <TeamColumn team={match.home_team} dim={finished && match.home_score < match.away_score} hero={hero} />
        <div className="flex min-w-24 flex-col items-center gap-1">
          {live || finished ? (
            <span dir="ltr" className={`num leading-none font-extrabold ${hero ? "text-[56px] sm:text-[64px]" : "text-[44px]"} ${finished ? "text-body" : "text-fg"}`}>
              {match.away_score} : {match.home_score}
            </span>
          ) : (
            <span dir="ltr" className={`num leading-none font-extrabold text-fg ${hero ? "text-[48px] sm:text-[56px]" : "text-[40px]"}`}>
              {formatKickoffTime(match.kickoff_at)}
            </span>
          )}
          <span dir="ltr" className="num text-sm font-bold">
            {status === "live" && <span className="text-brand">{match.minute ?? 0}&apos;</span>}
            {status === "halftime" && <span className="text-brand">HT</span>}
            {status === "penalties" && <span className="text-brand">PEN</span>}
            {finished && <span className="text-muted">FT</span>}
          </span>
          {!live && !finished && <span className="text-[11px] text-muted">{dateFmt.format(new Date(match.kickoff_at))}</span>}
        </div>
        <TeamColumn team={match.away_team} dim={finished && match.away_score < match.home_score} hero={hero} />
      </Link>

      {/* ما تحتاجه اللحظة */}
      {live && (
        <div className="space-y-2">
          <div className="h-1 overflow-hidden rounded-full bg-border" aria-hidden>
            <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, ((match.minute ?? (status === "halftime" ? 45 : 90)) / 90) * 100)}%` }} />
          </div>
          <p className="text-xs text-muted">{phaseLabel(match)}</p>
          <ServerChips servers={servers} />
        </div>
      )}

      {status === "scheduled" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-btn bg-bg px-4 py-3">
            <span className="text-xs text-muted">تبدأ بعد</span>
            <Countdown to={match.kickoff_at} className="text-xl" />
          </div>
          {servers.length > 0 && (
            <ul className="flex flex-wrap gap-1.5 text-[11px] text-body">
              <li className="rounded-full px-2.5 py-1 ring-1 ring-border">
                <span className="num">{servers.length}</span> {servers.length === 1 ? "سيرفر" : "سيرفرات"} عند الانطلاق
              </li>
              {[...new Set(servers.map((s) => s.commentary).filter(Boolean))].slice(0, 2).map((c) => (
                <li key={c} className="rounded-full px-2.5 py-1 ring-1 ring-border">
                  {c}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {finished && (
        <div className="space-y-3">
          <div className="midline" aria-hidden />
          <p className="text-sm text-body">{match.summary || "انتهت المباراة.. وبدأ الحديث."}</p>
        </div>
      )}

      {/* الإجراء */}
      <div className="mt-auto">
        {live ? (
          <Link
            href={href}
            className="flex items-center justify-center gap-2 rounded-btn bg-brand py-3 font-display font-extrabold text-brand-fg transition hover:bg-brand-pressed"
          >
            <PlayLine size={16} fill="currentColor" />
            {servers.length ? "شاهد الآن" : "ادخل الملعب"}
          </Link>
        ) : status === "scheduled" ? (
          <a
            href={`/match/${match.id}/calendar`}
            className="flex items-center justify-center gap-2 rounded-btn py-3 font-display font-bold text-info-text ring-1 ring-info/60 transition hover:bg-info/10"
          >
            <BellLine size={16} />
            ذكّرني بالصافرة
          </a>
        ) : finished && (match.highlights_url || match.replay_url) ? (
          <div className="grid grid-cols-2 gap-2">
            {match.highlights_url ? (
              <a href={match.highlights_url} target="_blank" rel="noopener" className="rounded-btn bg-fg py-2.5 text-center font-display font-bold text-bg transition hover:bg-body">
                الملخص
              </a>
            ) : (
              <Link href={href} className="rounded-btn bg-fg py-2.5 text-center font-display font-bold text-bg">
                التفاصيل
              </Link>
            )}
            {match.replay_url ? (
              <a href={match.replay_url} target="_blank" rel="noopener" className="rounded-btn py-2.5 text-center font-display font-bold text-fg ring-1 ring-border transition hover:bg-surface-2">
                الإعادة الكاملة
              </a>
            ) : (
              <Link href={href} className="rounded-btn py-2.5 text-center font-display font-bold text-fg ring-1 ring-border hover:bg-surface-2">
                الأحداث
              </Link>
            )}
          </div>
        ) : (
          <Link href={href} className="block rounded-btn py-2.5 text-center font-display font-bold text-fg ring-1 ring-border transition hover:bg-surface-2">
            تفاصيل المباراة
          </Link>
        )}
      </div>
    </article>
  );
}

function TeamColumn({ team, dim, hero = false }: { team: Team; dim: boolean; hero?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-col items-center gap-2 text-center ${dim ? "opacity-60" : ""}`}>
      <TeamCrest team={team} size={hero ? 72 : 52} />
      <span className={`line-clamp-2 font-display font-bold text-fg ${hero ? "text-base sm:text-xl" : "text-sm sm:text-base"}`}>{team.name}</span>
    </div>
  );
}
