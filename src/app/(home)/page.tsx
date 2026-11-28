import Link from "next/link";
import { BannerAd } from "@/components/ads/BannerAd";
import { PremiumPromo } from "@/components/ads/PremiumPromo";
import { PartnersSection } from "@/components/home/PartnersSection";
import { DateSelector } from "@/components/matches/DateSelector";
import { LeagueSection } from "@/components/matches/LeagueSection";
import { LiveRefresher } from "@/components/matches/LiveRefresher";
import { MatchFilters, MATCH_FILTERS, homeHref, type MatchFilter } from "@/components/matches/MatchFilters";
import { MatchTile } from "@/components/matches/MatchTile";
import { NewsCard } from "@/components/news/NewsCard";
import { ReviewsSection } from "@/components/reviews/ReviewsSection";
import { CalendarLine } from "@/components/ui/line-icons";
import { listNews } from "@/lib/data/content";
import { getMatchesByDate, groupByLeague } from "@/lib/data/matches";
import { isPremiumUser } from "@/lib/data/user";
import { isValidDateKey, todayKey } from "@/lib/utils/date";
import { isLive } from "@/lib/utils/match";
import type { MatchWithRelations } from "@/types/database";

type SearchParams = Promise<{ date?: string; filter?: string; league?: string }>;

const UPCOMING = new Set(["scheduled", "postponed"]);
const DONE = new Set(["finished", "cancelled"]);

/** ترتيب البطولات حسب الأولوية (الأقل أولاً) ثم الموعد */
const byLeagueThenKickoff = (a: MatchWithRelations, b: MatchWithRelations) =>
  a.league.priority - b.league.priority || a.kickoff_at.localeCompare(b.kickoff_at);

/**
 * الرئيسية — تسلسل بصري واضح: المباشر أولاً (بطاقات كبيرة)، ثم القادمة، ثم المنتهية،
 * داخل كل قسم البطولات حسب أولويتها (دوري نجوم العراق والبطولات العربية في المقدمة).
 */
export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const today = todayKey();
  const date = isValidDateKey(params.date) ? params.date : today;
  const filter: MatchFilter = MATCH_FILTERS.includes(params.filter as MatchFilter) ? (params.filter as MatchFilter) : "all";

  const [all, isPremium, latestNews] = await Promise.all([getMatchesByDate(date), isPremiumUser(), listNews({ limit: 4 })]);

  // البطولات الموجودة في هذا اليوم (لفلتر البطولة)
  const dayLeagues = [...new Map(all.map((m) => [m.league.id, m.league])).values()].sort((a, b) => a.priority - b.priority);
  const leagueKey = (l: MatchWithRelations["league"]) => l.slug ?? l.id;
  const activeLeague = dayLeagues.find((l) => leagueKey(l) === params.league);
  const matches = activeLeague ? all.filter((m) => m.league.id === activeLeague.id) : all;

  const live = matches.filter((m) => isLive(m.status)).sort(byLeagueThenKickoff);
  const upcoming = matches.filter((m) => UPCOMING.has(m.status));
  const finished = matches.filter((m) => DONE.has(m.status));
  const counts = { all: matches.length, live: live.length, upcoming: upcoming.length, finished: finished.length };

  // البطاقة الكبيرة أعلى الصفحة: المميزة المباشرة ← أول مباشرة (حسب أولوية البطولة) ← المميزة المجدولة
  const hero = live.find((m) => m.is_featured) ?? live[0] ?? upcoming.find((m) => m.is_featured && m.status === "scheduled");
  const otherLive = live.filter((m) => m.id !== hero?.id);
  const heroIsLive = Boolean(hero && live.some((m) => m.id === hero.id));

  const show = (f: MatchFilter) => filter === "all" || filter === f;
  const dateParam = date === today ? undefined : date;

  return (
    <div className="space-y-12">
      <LiveRefresher enabled={live.length > 0} />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5">
          <header className="space-y-4">
            <h1 className="text-3xl font-extrabold sm:text-4xl">{date === today ? "مباريات اليوم" : "المباريات"}</h1>
            <DateSelector selected={date} filter={filter === "all" ? undefined : filter} league={activeLeague ? leagueKey(activeLeague) : undefined} />
            <MatchFilters active={filter} date={dateParam} league={activeLeague ? leagueKey(activeLeague) : undefined} counts={counts} />
            {dayLeagues.length > 1 && (
              <nav aria-label="تصفية حسب البطولة" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
                <LeagueChip href={homeHref({ date: dateParam, filter })} active={!activeLeague}>
                  كل البطولات
                </LeagueChip>
                {dayLeagues.map((l) => (
                  <LeagueChip key={l.id} href={homeHref({ date: dateParam, filter, league: leagueKey(l) })} active={activeLeague?.id === l.id}>
                    {l.name}
                  </LeagueChip>
                ))}
              </nav>
            )}
          </header>

          {matches.length === 0 && <EmptyState text="لا مباريات في هذا اليوم.. جرّب يوماً آخر." />}

          {/* 1) البطاقة الكبيرة: مباراة اللحظة (مباشرة أو مميزة) */}
          {hero && (heroIsLive ? show("live") : filter === "all") && (
            <section aria-labelledby="hero-h" className="space-y-3">
              <SectionTitle id="hero-h" live={heroIsLive}>
                {heroIsLive ? "مباشر الآن" : "مباراة اليوم"}
              </SectionTitle>
              <MatchTile match={hero} hero />
            </section>
          )}

          {/* 2) بقية المباريات المباشرة */}
          {show("live") && otherLive.length > 0 && (
            <section aria-label="مباريات مباشرة أخرى" className="grid gap-4 md:grid-cols-2">
              {otherLive.map((m) => (
                <MatchTile key={m.id} match={m} />
              ))}
            </section>
          )}
          {filter === "live" && live.length === 0 && matches.length > 0 && <EmptyState text="لا بث مباشر الآن.. الصافرة قادمة." />}

          {/* إعلان واحد بعد البطاقات الكبيرة — بحجم محجوز (لا قفز) */}
          <BannerAd slot="home-top" hidden={isPremium} />

          {/* القادمة */}
          {show("upcoming") && upcoming.length > 0 && (
            <section aria-labelledby="up-h" className="space-y-3">
              <SectionTitle id="up-h">القادمة</SectionTitle>
              {groupByLeague(upcoming).map((group, i, arr) => (
                <div key={group.league.id} className="space-y-4">
                  <LeagueSection group={group} />
                  {i % 3 === 2 && i !== arr.length - 1 && <BannerAd slot={`home-inline-${i}`} hidden={isPremium} />}
                </div>
              ))}
            </section>
          )}
          {filter === "upcoming" && upcoming.length === 0 && matches.length > 0 && <EmptyState text="لا مباريات قادمة في هذا اليوم." />}

          {/* انتهت */}
          {show("finished") && finished.length > 0 && (
            <section aria-labelledby="ft-h" className="space-y-3">
              {filter === "all" && (upcoming.length > 0 || live.length > 0) && <div className="midline my-2" aria-hidden />}
              <SectionTitle id="ft-h">انتهت</SectionTitle>
              {groupByLeague(finished).map((group) => (
                <LeagueSection key={group.league.id} group={group} />
              ))}
            </section>
          )}
          {filter === "finished" && finished.length === 0 && matches.length > 0 && <EmptyState text="لم تنتهِ أي مباراة بعد." />}
        </div>

        {/* الشريط الجانبي */}
        <aside className="space-y-4">
          <div className="space-y-4 lg:sticky lg:top-20">
            {latestNews.items.length > 0 && (
              <section className="rounded-card border border-border bg-surface p-2">
                <h2 className="flex items-center justify-between px-3 py-2 text-base font-bold">
                  آخر الأخبار
                  <Link href="/news" className="font-sans text-xs font-semibold text-info-text hover:underline">
                    كل الأخبار
                  </Link>
                </h2>
                {latestNews.items.map((n) => (
                  <NewsCard key={n.id} news={n} compact />
                ))}
              </section>
            )}
            {!isPremium && <PremiumPromo />}
            <div className="hidden lg:block">
              <BannerAd slot="home-sidebar" size="rectangle" hidden={isPremium} />
            </div>
          </div>
        </aside>
      </div>

      <div className="midline" aria-hidden />
      <ReviewsSection />
      <PartnersSection />
    </div>
  );
}

function SectionTitle({ id, live, children }: { id: string; live?: boolean; children: React.ReactNode }) {
  return (
    <h2 id={id} className="flex items-center gap-2 text-xl font-extrabold">
      {live && <span className="live-dot" aria-hidden />}
      {children}
    </h2>
  );
}

function LeagueChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ring-1 transition ${
        active ? "bg-info/15 text-info-text ring-info/40" : "text-muted ring-border hover:text-fg"
      }`}
    >
      {children}
    </Link>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-border bg-surface py-14 text-center text-muted">
      <CalendarLine size={28} />
      <p>{text}</p>
    </div>
  );
}
