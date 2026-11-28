import type { Metadata } from "next";
import Link from "next/link";
import { BannerAd } from "@/components/ads/BannerAd";
import { NewsCard } from "@/components/news/NewsCard";
import { listActiveLeagues, listNews } from "@/lib/data/content";
import { isPremiumUser } from "@/lib/data/user";
import { pageOpenGraph } from "@/lib/brand";

const title = "الأخبار";
const description = "آخر أخبار الدوريات العربية: دوري نجوم العراق، الدوري السعودي، الدوري المصري وغيرها.";
export const metadata: Metadata = { title, description, ...pageOpenGraph(title, description) };

export default async function NewsPage({ searchParams }: { searchParams: Promise<{ page?: string; league?: string }> }) {
  const params = await searchParams;
  const page = Math.min(100, Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1));
  const [leagues, isPremium] = await Promise.all([listActiveLeagues(), isPremiumUser()]);
  const league = leagues.find((l) => l.slug === params.league || l.id === params.league);
  const { items, hasMore } = await listNews({ leagueId: league?.id, page });
  const pageHref = (p: number) =>
    `/news?${new URLSearchParams({ ...(league ? { league: league.slug ?? league.id } : {}), page: String(p) })}`;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">{league ? `أخبار ${league.name}` : "الأخبار"}</h1>

      {leagues.length > 0 && (
        <nav aria-label="تصفية حسب البطولة" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          <Chip href="/news" active={!league}>
            الكل
          </Chip>
          {leagues.map((l) => (
            <Chip key={l.id} href={`/news?league=${l.slug ?? l.id}`} active={league?.id === l.id}>
              {l.name}
            </Chip>
          ))}
        </nav>
      )}

      <BannerAd slot="news" hidden={isPremium} />

      {items.length === 0 ? (
        <p className="rounded-card border border-border bg-surface py-16 text-center text-muted">لا توجد أخبار منشورة بعد.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((n) => (
            <NewsCard key={n.id} news={n} />
          ))}
        </div>
      )}

      {(page > 1 || hasMore) && (
        <nav aria-label="الصفحات" className="flex justify-center gap-3">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className="rounded-full bg-surface px-4 py-2 text-sm ring-1 ring-border hover:bg-surface-2">
              → الأحدث
            </Link>
          )}
          {hasMore && (
            <Link href={pageHref(page + 1)} className="rounded-full bg-surface px-4 py-2 text-sm ring-1 ring-border hover:bg-surface-2">
              الأقدم ←
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold ring-1 ${
        active ? "bg-brand/15 text-brand ring-brand/30" : "bg-surface text-muted ring-border hover:text-fg"
      }`}
    >
      {children}
    </Link>
  );
}
