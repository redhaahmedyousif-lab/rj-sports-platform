import "server-only";
import type { MatchOption } from "@/components/admin/NewsForm";
import { listAdminMatches } from "@/lib/admin/data";
import { APP_TIMEZONE } from "@/lib/utils/date";

const fmt = new Intl.DateTimeFormat("ar-u-nu-latn", { timeZone: APP_TIMEZONE, day: "numeric", month: "short" });

/** خيارات ربط الخبر بمباراة: آخر 300 مباراة (الأحدث أولاً) */
export async function getNewsMatchOptions(): Promise<MatchOption[]> {
  const rows = await listAdminMatches("all");
  return rows.map((m) => ({ id: m.id, label: `${m.home_team.name} × ${m.away_team.name} — ${fmt.format(new Date(m.kickoff_at))}` }));
}
