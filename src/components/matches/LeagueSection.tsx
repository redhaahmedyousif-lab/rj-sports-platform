import Link from "next/link";
import type { LeagueGroup } from "@/lib/data/matches";
import { isLive } from "@/lib/utils/match";
import { TrophyLine } from "@/components/ui/line-icons";
import { MatchCard } from "./MatchCard";

/** بطاقة بطولة تحتوي مبارياتها (صفوف) — الذهبي فقط للكؤوس والبطولات القارية */
export function LeagueSection({ group }: { group: LeagueGroup }) {
  const liveCount = group.matches.filter((m) => isLive(m.status)).length;
  const knockout = group.league.kind === "cup" || group.league.kind === "continental";

  return (
    <section className="overflow-hidden rounded-card border border-border bg-surface">
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        {group.league.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- شعارات من مصادر متعددة
          <img src={group.league.logo_url} alt="" className="size-7 object-contain" loading="lazy" />
        ) : (
          <span className={`grid size-7 place-items-center rounded-badge bg-surface-2 ${knockout ? "text-gold" : "text-brand"}`}>
            {knockout ? <TrophyLine size={15} /> : <span className="font-display text-xs font-extrabold">{group.league.name.slice(0, 1)}</span>}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold">
            <Link href={`/leagues/${group.league.slug ?? group.league.id}`} className="hover:text-brand">
              {group.league.name}
            </Link>
          </h3>
          {group.league.country && <p className="text-xs text-muted">{group.league.country}</p>}
        </div>
        {liveCount > 0 && (
          <span className="ms-auto flex items-center gap-1.5 rounded-full bg-live/15 px-2.5 py-1 text-xs font-bold text-live-text">
            <span className="live-dot" aria-hidden />
            <span className="num">{liveCount}</span> مباشر
          </span>
        )}
      </header>
      <ul className="divide-y divide-border">
        {group.matches.map((match) => (
          <li key={match.id}>
            <MatchCard match={match} />
          </li>
        ))}
      </ul>
    </section>
  );
}
