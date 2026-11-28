import type { Metadata } from "next";
import Link from "next/link";
import { LEAGUE_KIND_LABEL } from "@/lib/admin/content-validation";
import { listActiveLeagues } from "@/lib/data/content";
import { pageOpenGraph } from "@/lib/brand";
import type { League, LeagueKind } from "@/types/database";

const title = "البطولات";
const description = "الدوريات والبطولات العربية والقارية: المباريات، النتائج، جدول الترتيب والأخبار.";
export const metadata: Metadata = { title, description, ...pageOpenGraph(title, description) };

const ORDER: LeagueKind[] = ["league", "cup", "continental", "international"];
const SECTION_TITLE: Record<LeagueKind, string> = {
  league: "الدوريات",
  cup: "الكؤوس المحلية",
  continental: "البطولات القارية والإقليمية",
  international: "المنتخبات",
};

export default async function LeaguesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const term = q?.trim().slice(0, 50) ?? "";
  const all = await listActiveLeagues();
  const leagues = term ? all.filter((l) => `${l.name} ${l.country ?? ""}`.includes(term)) : all;

  const groups = ORDER.map((kind) => ({ kind, items: leagues.filter((l) => (l.kind ?? "league") === kind) })).filter((g) => g.items.length);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">البطولات</h1>
        <form role="search" className="w-full sm:w-72">
          <input
            name="q"
            defaultValue={term}
            placeholder="ابحث عن بطولة أو دولة…"
            aria-label="بحث"
            className="w-full rounded-full border border-border bg-surface px-4 py-2 text-sm outline-none focus:border-brand"
          />
        </form>
      </div>

      {groups.length === 0 && <p className="rounded-card border border-border bg-surface py-16 text-center text-muted">لا توجد بطولات مطابقة.</p>}

      {groups.map((g) => (
        <section key={g.kind} className="space-y-3">
          <h2 className="text-sm font-bold text-muted">{SECTION_TITLE[g.kind]}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {g.items.map((l) => (
              <li key={l.id}>
                <LeagueTile league={l} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function LeagueTile({ league }: { league: League }) {
  return (
    <Link
      href={`/leagues/${league.slug ?? league.id}`}
      className="flex items-center gap-3 rounded-card border border-border bg-surface p-4 transition hover:border-brand/50 hover:bg-surface-2"
    >
      {league.logo_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- شعارات من مصادر متعددة
        <img src={league.logo_url} alt="" className="size-10 shrink-0 object-contain" loading="lazy" />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-btn bg-surface-2 font-bold text-brand">{league.name.slice(0, 1)}</span>
      )}
      <span className="min-w-0">
        <span className="block truncate font-bold">{league.name}</span>
        <span className="block text-xs text-muted">
          {[league.country, league.kind && league.kind !== "league" ? LEAGUE_KIND_LABEL[league.kind] : null, league.season].filter(Boolean).join(" · ")}
        </span>
      </span>
    </Link>
  );
}
