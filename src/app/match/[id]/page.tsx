import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BannerAd } from "@/components/ads/BannerAd";
import { PremiumPromo } from "@/components/ads/PremiumPromo";
import { UpgradeMoment } from "@/components/ads/UpgradeMoment";
import { Lineups } from "@/components/match/Lineups";
import { LiveMatchUpdates } from "@/components/match/LiveMatchUpdates";
import { MatchHeader } from "@/components/match/MatchHeader";
import { MatchStats } from "@/components/match/MatchStats";
import { MatchTabs } from "@/components/match/MatchTabs";
import { MatchTimeline } from "@/components/match/MatchTimeline";
import { MatchCardCompact } from "@/components/matches/MatchCardCompact";
import { NewsCard } from "@/components/news/NewsCard";
import { StreamPlaceholder } from "@/components/player/StreamPlaceholder";
import { WatchPanel } from "@/components/player/WatchPanel";
import { getBanner, listNews } from "@/lib/data/content";
import { getLiveMatches, getMatchById } from "@/lib/data/matches";
import { isPremiumUser } from "@/lib/data/user";
import { pageOpenGraph } from "@/lib/brand";
import { commercialAllowed, hasStarted, isLive, matchServers } from "@/lib/utils/match";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const match = await getMatchById(id);
  if (!match) return { title: "المباراة غير موجودة" };

  const title = `${match.home_team.name} ضد ${match.away_team.name}`;
  const description = `${title} — ${match.league.name}: شاهد البث، الأحداث، الإحصائيات والتشكيلة.`;
  return { title, description, ...pageOpenGraph(title, description) };
}

export default async function MatchPage({ params, searchParams }: Props) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  const [match, isPremium, liveNow] = await Promise.all([getMatchById(id), isPremiumUser(), getLiveMatches()]);
  if (!match) notFound();

  const live = isLive(match.status);
  const servers = matchServers(match);
  const canWatch = servers.length > 0 && hasStarted(match.status);
  const otherLive = liveNow.filter((m) => m.id !== match.id).slice(0, 6);

  // قواعد «عدم الإزعاج»: لا محتوى تجاري في آخر 10 دقائق أو بدل الضائع أو الترجيح
  const quiet = !commercialAllowed(match);
  const showAds = !isPremium && !quiet;

  const [sponsor, matchNews] = await Promise.all([
    showAds ? getBanner("player") : Promise.resolve(null),
    listNews({ matchId: match.id, limit: 3 }).then((r) => (r.items.length ? r : listNews({ leagueId: match.league_id, limit: 3 }))),
  ]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <LiveMatchUpdates matchId={match.id} active={live} kickoffAt={match.kickoff_at} />

      <div className="min-w-0 space-y-5">
        {canWatch ? (
          <WatchPanel
            servers={servers}
            title={`${match.home_team.name} ضد ${match.away_team.name}`}
            isLive={live}
            isPremium={isPremium}
            allowAds={showAds}
            sponsor={sponsor ? { title: sponsor.title, link_url: sponsor.link_url } : null}
            goal={{
              matchId: match.id,
              homeName: match.home_team.name,
              awayName: match.away_team.name,
              homeScore: match.home_score,
              awayScore: match.away_score,
            }}
          />
        ) : (
          <StreamPlaceholder kickoffAt={match.kickoff_at} hasStream={servers.length > 0} serversCount={servers.length} finished={match.status === "finished"} />
        )}

        {/* بطاقة الترقية: مرة في الجلسة، بين الشوطين أو بعد الصافرة — تحت المشغّل لا فوقه */}
        <UpgradeMoment status={match.status} isPremium={isPremium} />

        <MatchHeader match={match} />

        {showAds && <BannerAd slot="match-top" />}

        <MatchTabs
          initial={tab}
          tabs={[
            { id: "timeline", label: "الأحداث", content: <MatchTimeline match={match} /> },
            { id: "stats", label: "الإحصائيات", content: <MatchStats match={match} /> },
            { id: "lineups", label: "التشكيلة", content: <Lineups match={match} /> },
          ]}
        />

        {/* بطاقات الأخبار: في صفحة المباراة خارج البث، لا فوقه */}
        {matchNews.items.length > 0 && (
          <section aria-labelledby="news-h" className="space-y-3">
            <div className="midline" aria-hidden />
            <h2 id="news-h" className="text-xl font-extrabold">
              حكاية المباراة
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {matchNews.items.map((n) => (
                <NewsCard key={n.id} news={n} />
              ))}
            </div>
          </section>
        )}
      </div>

      <aside className="space-y-4">
        <div className="space-y-4 lg:sticky lg:top-20">
          {otherLive.length > 0 && (
            <section className="overflow-hidden rounded-card border border-border bg-surface">
              <h2 className="flex items-center gap-2 border-b border-border px-4 py-3 text-sm font-bold">
                <span className="live-dot" aria-hidden />
                مباريات مباشرة أخرى
              </h2>
              <ul className="divide-y divide-border">
                {otherLive.map((m) => (
                  <li key={m.id}>
                    <MatchCardCompact match={m} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {showAds && (
            <>
              <div className="hidden lg:block">
                <PremiumPromo />
              </div>
              <BannerAd slot="match-sidebar" size="rectangle" />
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
