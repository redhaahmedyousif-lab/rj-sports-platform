import Link from "next/link";

export type MatchFilter = "all" | "live" | "upcoming" | "finished";
export const MATCH_FILTERS: MatchFilter[] = ["all", "live", "upcoming", "finished"];

const LABEL: Record<MatchFilter, string> = {
  all: "الكل",
  live: "مباشر",
  upcoming: "القادمة",
  finished: "انتهت",
};

/** رابط الرئيسية مع الحفاظ على اليوم والبطولة */
export function homeHref({ date, filter, league }: { date?: string; filter?: MatchFilter; league?: string }) {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (filter && filter !== "all") params.set("filter", filter);
  if (league) params.set("league", league);
  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}

/** فلاتر الحالة (Pill) + عدّاد لكل حالة */
export function MatchFilters({
  active,
  date,
  league,
  counts,
}: {
  active: MatchFilter;
  date?: string;
  league?: string;
  counts: Record<MatchFilter, number>;
}) {
  return (
    <nav aria-label="تصفية حسب الحالة" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
      {MATCH_FILTERS.map((key) => {
        const isActive = key === active;
        return (
          <Link
            key={key}
            aria-current={isActive ? "page" : undefined}
            href={homeHref({ date, filter: key, league })}
            className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${
              isActive ? "bg-brand/12 text-brand ring-brand/40" : "bg-surface text-body ring-border hover:bg-surface-2 hover:text-fg"
            }`}
          >
            {key === "live" && counts.live > 0 && <span className="live-dot" aria-hidden />}
            {LABEL[key]}
            <span className="num text-xs text-muted">{counts[key]}</span>
          </Link>
        );
      })}
    </nav>
  );
}
