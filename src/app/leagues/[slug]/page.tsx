import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StandingsTable } from "@/components/leagues/StandingsTable";
import { MatchCard } from "@/components/matches/MatchCard";
import { NewsCard } from "@/components/news/NewsCard";
import { getLeague, getLeagueMatches, getStandings, listNews } from "@/lib/data/content";
import { pageOpenGraph } from "@/lib/brand";
import { APP_TIMEZONE, toDateKey } from "@/lib/utils/date";
import type { MatchWithRelations } from "@/types/database";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string }>;
};

const TABS = [
  { id: "matches", label: "المباريات" },
  { id: "results", label: "النتائج" },
  { id: "table", label: "الترتيب" },
  { id: "news", label: "الأخبار" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const league = await getLeague((await params).slug);
  if (!league) return { title: "البطولة غير موجودة" };
  const description = `${league.name}${league.season ? ` ${league.season}` : ""}: المباريات القادمة، النتائج، جدول الترتيب وآخر الأخبار.`;
  return { title: league.name, description, ...pageOpenGraph(league.name, description) };
}

const dayFmt = new Intl.DateTimeFormat("ar-u-nu-latn", { timeZone: APP_TIMEZONE, weekday: "long", day: "numeric", month: "long" });

/** تجميع حسب اليوم ثم الجولة — مثل «الجمعة 27 نوفمبر · الجولة 15» */
function groupByDay(matches: MatchWithRelations[]) {
  const groups: { key: string; title: string; matches: MatchWithRelations[] }[] = [];
  for (const m of matches) {
    const key = toDateKey(m.kickoff_at);
    let g = groups.find((x) => x.key === key);
    if (!g) groups.push((g = { key, title: dayFmt.format(new Date(m.kickoff_at)), matches: [] }));
    g.matches.push(m);
  }
  return groups;
}

export default async function LeaguePage({ params, searchParams }: Props) {
  const [{ slug }, { tab: tabParam }] = await Promise.all([params, searchParams]);
  const league = await getLeague(slug);
  if (!league) notFound();
  const tab: Tab = TABS.some((t) => t.id === tabParam) ? (tabParam as Tab) : "matches";
  const base = `/leagues/${league.slug ?? league.id}`;

  const [matches, standings, news] = await Promise.all([
    getLeagueMatches(league.id),
    tab === "table" || tab === "matches" ? getStandings(league.id) : Promise.resolve(null),
    tab === "news" || tab === "matches" ? listNews({ leagueId: league.id, limit: tab === "news" ? 24 : 3 }) : Promise.resolve(null),
  ]);

  const list = tab === "results" ? matches.results : [...matches.live, ...matches.upcoming];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center gap-4 rounded-card border border-border bg-surface p-5">
        {league.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- شعارات من مصادر متعددة
          <img src={league.logo_url} alt="" className="size-14 object-contain" />
        ) : (
          <span className="grid size-14 place-items-center rounded-card bg-surface-2 text-2xl font-extrabold text-brand">{league.name.slice(0, 1)}</span>
        )}
        <div>
          <h1 className="text-2xl font-extrabold">{league.name}</h1>
          <p className="text-sm text-muted">{[league.country, league.season].filter(Boolean).join(" · ")}</p>
        </div>
        {matches.live.length > 0 && (
          <span className="ms-auto rounded-full bg-live/15 px-3 py-1 text-sm font-bold text-live">{matches.live.length} مباشر الآن</span>
        )}
      </header>

      <nav aria-label="أقسام البطولة" className="no-scrollbar flex gap-1 overflow-x-auto rounded-full bg-surface p-1 ring-1 ring-border sm:inline-flex">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.id === "matches" ? base : `${base}?tab=${t.id}`}
            aria-current={t.id === tab ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold ${t.id === tab ? "bg-surface-2 text-fg" : "text-muted hover:text-fg"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          {(tab === "matches" || tab === "results") &&
            (list.length === 0 ? (
              <Empty text={tab === "results" ? "لا توجد نتائج مسجلة بعد." : "لا توجد مباريات قادمة مسجلة."} />
            ) : (
              groupByDay(list).map((g) => (
                <section key={g.key} className="overflow-hidden rounded-card border border-border bg-surface">
                  <h2 className="border-b border-border px-4 py-2.5 text-sm font-bold">
                    {g.title}
                    {g.matches[0].round && <span className="ms-2 font-normal text-muted">· {g.matches[0].round}</span>}
                  </h2>
                  <ul className="divide-y divide-border">
                    {g.matches.map((m) => (
                      <li key={m.id}>
                        <MatchCard match={m} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            ))}

          {tab === "table" && standings && <FullTable standings={standings} />}

          {tab === "news" &&
            news &&
            (news.items.length === 0 ? (
              <Empty text="لا توجد أخبار لهذه البطولة بعد." />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {news.items.map((n) => (
                  <NewsCard key={n.id} news={n} />
                ))}
              </div>
            ))}
        </div>

        {tab === "matches" && (
          <aside className="space-y-4">
            {/* الجانبي يعرض الجدول الرسمي (اليدوي) فقط — المحسوب من بيانات جزئية قد يضلّل بدون التنويه الموجود في تبويب الترتيب */}
            {standings && standings.source === "manual" && standings.rows.length > 0 && (
              <section className="rounded-card border border-border bg-surface">
                <h2 className="flex items-center justify-between border-b border-border px-4 py-2.5 text-sm font-bold">
                  الترتيب
                  <Link href={`${base}?tab=table`} className="text-xs font-normal text-muted hover:text-fg">
                    الجدول الكامل ←
                  </Link>
                </h2>
                <StandingsTable rows={standings.rows.slice(0, 8)} compact />
              </section>
            )}
            {news && news.items.length > 0 && (
              <section className="rounded-card border border-border bg-surface p-2">
                <h2 className="px-3 py-2 text-sm font-bold">آخر الأخبار</h2>
                {news.items.map((n) => (
                  <NewsCard key={n.id} news={n} compact />
                ))}
              </section>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

function FullTable({ standings }: { standings: Awaited<ReturnType<typeof getStandings>> }) {
  if (standings.rows.length === 0) return <Empty text="جدول الترتيب غير متوفر بعد." />;
  return (
    <section className="rounded-card border border-border bg-surface">
      <StandingsTable rows={standings.rows} />
      <p className="border-t border-border px-4 py-2 text-xs text-muted">
        {standings.source === "manual"
          ? `الجدول الرسمي${standings.updatedAt ? ` — آخر تحديث ${new Intl.DateTimeFormat("ar-u-nu-latn", { timeZone: APP_TIMEZONE, dateStyle: "medium" }).format(new Date(standings.updatedAt))}` : ""}`
          : "محسوب تلقائياً من المباريات المنتهية المسجّلة في المنصة فقط — قد يختلف عن الجدول الرسمي."}
      </p>
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-card border border-border bg-surface py-16 text-center text-muted">{text}</p>;
}
