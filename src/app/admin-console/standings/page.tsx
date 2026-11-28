import { StandingsEditor } from "@/components/admin/StandingsEditor";
import { requireAdmin } from "@/lib/admin/auth";
import { getCatalog, getStandingsEditor } from "@/lib/admin/data";

export const metadata = { title: "جداول الترتيب" };

export default async function StandingsAdminPage({ searchParams }: { searchParams: Promise<{ league?: string }> }) {
  const { basePath } = await requireAdmin();
  const { league: leagueParam } = await searchParams;
  const { leagues } = await getCatalog();
  const competitions = leagues.filter((l) => (l.kind ?? "league") === "league");
  const league = competitions.find((l) => l.id === leagueParam) ?? competitions[0];
  const data = league ? await getStandingsEditor(league.id) : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">جداول الترتيب</h1>
        <p className="mt-1 text-sm text-muted">
          الجدول اليدوي يُعرض في صفحة البطولة كما تدخله (للمطابقة مع الجدول الرسمي). إذا تُرك فارغاً يُحسب الترتيب تلقائياً من المباريات المنتهية المسجّلة في المنصة.
        </p>
      </div>

      <form role="search" action={`${basePath}/standings`} className="flex gap-2">
        <select name="league" defaultValue={league?.id} aria-label="البطولة" className="flex-1 rounded-full border border-border bg-surface px-4 py-2 text-sm">
          {competitions.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-full bg-surface-2 px-4 py-2 text-sm font-semibold ring-1 ring-border">عرض</button>
      </form>

      {!league || !data ? (
        <p className="text-sm text-muted">أضف بطولة من نوع «دوري» أولاً.</p>
      ) : data.teams.length === 0 ? (
        <p className="rounded-card border border-dashed border-border px-4 py-10 text-center text-sm text-muted">
          لا توجد فرق مرتبطة بـ «{league.name}». اربط الفرق بالبطولة من صفحة الفرق، أو أضف مباريات لها.
        </p>
      ) : (
        <div className="rounded-card border border-border bg-surface p-4">
          <h2 className="mb-3 font-bold">
            {league.name} {league.season && <span className="text-sm font-normal text-muted">({league.season})</span>}
            <span className="ms-2 text-xs font-normal text-muted">{data.manual.length ? `جدول يدوي — ${data.manual.length} فريقاً` : "لا يوجد جدول يدوي (يُعرض المحسوب)"}</span>
          </h2>
          <StandingsEditor key={league.id} leagueId={league.id} teams={data.teams} manual={data.manual} computed={data.computed} />
        </div>
      )}
    </div>
  );
}
