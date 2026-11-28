import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProvider } from "./providers";
import type { ProviderFixture, ProviderStanding, ProviderTeam } from "./types";

/**
 * محرك المزامنة الموحّد (API-Football + API Ninjas): يجلب المواعيد والنتائج (والترتيب اختيارياً)
 * ويحدّث القاعدة. كل بطولة تُزامَن من مزوّد واحد فقط (leagues.sync_provider) فلا تعارض بينهما.
 *
 * قاعدة الحماية الذكية:
 * 1. يُحدَّث فقط: الموعد، الحالة، الدقيقة، النتيجة، الجولة، الملعب (إن كان فارغاً).
 *    النتيجة/الدقيقة غير المعروفة لدى المزوّد (null) لا تُصفِّر القيمة الحالية.
 * 2. لا يلمس أبداً: سيرفرات البث (جدول stream_servers)، stream_url، المميزة، الملخص/الإعادة،
 *    الإحصائيات، التشكيلة، الأحداث (تنبيهات «هدف»).
 * 3. أي مباراة عليها manual_lock تُتجاوز بالكامل. القفل يُوضع تلقائياً (trigger) عند أي تعديل
 *    من مشرف على الحالة/الدقيقة/النتيجة/الموعد — بما فيها إرسال «هدف» من غرفة المباشر.
 *    ويُعاد التحقق من القفل لحظة الكتابة (eq manual_lock=false) لتجنب السباق مع المشرف.
 * 4. البطولات لا تُزامَن إلا إذا فعّلها المشرف (sync_enabled) — الافتراضي معطّل.
 * 5. منع التكرار: المباراة بمرجعها «provider:id» (فريد)، والفريق بـ teams.external_ref أو team_refs،
 *    والمباراة المُدخلة يدوياً تُتبنّى (نفس الفريقين وقريبة الموعد) بدل إنشاء نسخة ثانية.
 * 6. جدول الترتيب لا يُكتب إلا إذا فعّل المشرف sync_standings للبطولة.
 */

export interface LeagueSyncResult {
  league: string;
  provider?: string;
  fetched: number;
  inserted: number;
  updated: number;
  adopted: number;
  skippedLocked: number;
  unchanged: number;
  createdTeams?: number;
  linkedTeams?: number;
  standings?: number;
  standingsError?: string;
  unmappedTeams: string[];
  error?: string;
}

export interface SyncSummary {
  runId: string | null;
  status: "ok" | "partial" | "error" | "skipped";
  leagues: LeagueSyncResult[];
  message?: string;
}

interface LeagueRow {
  id: string;
  name: string;
  kind: string | null;
  priority: number | null;
  country: string | null;
  season: string | null;
  sync_provider: string | null;
  sync_external_id: string | null;
  sync_create_teams: boolean;
  sync_standings?: boolean;
}

interface MatchRow {
  id: string;
  home_team_id: string;
  away_team_id: string;
  kickoff_at: string;
  status: string;
  minute: number | null;
  home_score: number;
  away_score: number;
  round: string | null;
  venue: string | null;
  manual_lock: boolean;
  external_ref: string | null;
}

const STALE_RUN_MS = 10 * 60_000;
const ADOPT_WINDOW_MS = 36 * 3600_000;
/** الدوريات المحلية أولاً: تُنشأ فرقها تحت دوريها قبل أن تظهر في بطولة قارية */
const KIND_ORDER: Record<string, number> = { league: 0, cup: 1, continental: 2, international: 3 };

const emptyResult = (league: string, provider?: string): LeagueSyncResult => ({
  league,
  provider,
  fetched: 0,
  inserted: 0,
  updated: 0,
  adopted: 0,
  skippedLocked: 0,
  unchanged: 0,
  unmappedTeams: [],
});

export async function runSync({ trigger, leagueId }: { trigger: "cron" | "manual"; leagueId?: string }): Promise<SyncSummary> {
  const db = createAdminClient();

  // منع التشغيل المتزامن (كرون + يدوي في نفس الوقت)
  const { data: running } = await db
    .from("sync_runs")
    .select("id")
    .eq("status", "running")
    .gte("started_at", new Date(Date.now() - STALE_RUN_MS).toISOString())
    .limit(1);
  if (running && running.length) return { runId: null, status: "skipped", leagues: [], message: "مزامنة أخرى قيد التشغيل الآن." };

  const { data: run } = await db.from("sync_runs").insert({ trigger, status: "running" }).select("id").single();
  const runId = (run?.id as string | undefined) ?? null;
  const finish = async (summary: Omit<SyncSummary, "runId">) => {
    if (runId) {
      await db
        .from("sync_runs")
        .update({ status: summary.status, finished_at: new Date().toISOString(), stats: { leagues: summary.leagues }, error: summary.message ?? null })
        .eq("id", runId);
    }
    return { runId, ...summary };
  };

  // select("*") حتى يعمل المحرك قبل/بعد migration 0011 (sync_standings)
  let query = db.from("leagues").select("*").eq("sync_enabled", true).not("sync_provider", "is", null).not("sync_external_id", "is", null);
  if (leagueId) query = query.eq("id", leagueId);
  const { data: leagues, error: leaguesError } = await query;
  if (leaguesError) return finish({ status: "error", leagues: [], message: leaguesError.message });
  if (!leagues || leagues.length === 0) return finish({ status: "skipped", leagues: [], message: "لا توجد بطولات مفعّلة للمزامنة." });

  const ordered = (leagues as LeagueRow[]).sort(
    (a, b) => (KIND_ORDER[a.kind ?? "league"] ?? 9) - (KIND_ORDER[b.kind ?? "league"] ?? 9) || (a.priority ?? 999) - (b.priority ?? 999),
  );

  const results: LeagueSyncResult[] = [];
  for (const league of ordered) {
    const provider = getProvider(league.sync_provider);
    if (!provider) {
      results.push({ ...emptyResult(league.name, league.sync_provider ?? undefined), error: "مزوّد غير مدعوم" });
      continue;
    }
    // المفتاح يُقرأ من البيئة ولا يُطبع أو يُخزَّن في السجل أبداً
    const key = process.env[provider.envKey];
    if (!key) {
      results.push({ ...emptyResult(league.name, provider.id), error: `${provider.envKey} غير مضبوط` });
      continue;
    }
    const pl = { externalId: league.sync_external_id!, season: league.season };
    try {
      const fixtures = await provider.fetchFixtures(pl, key);
      const result = await syncLeague(db, league, fixtures);
      result.provider = provider.id;
      if (league.sync_standings) {
        try {
          const rows = await provider.fetchStandings(pl, key);
          result.standings = await syncStandings(db, league, rows, result);
        } catch (e) {
          result.standingsError = safeMessage(e);
        }
      }
      results.push(result);
      await db.from("leagues").update({ synced_at: new Date().toISOString() }).eq("id", league.id);
    } catch (e) {
      results.push({ ...emptyResult(league.name, provider.id), error: safeMessage(e) });
    }
  }

  const failed = results.filter((r) => r.error).length;
  const status = failed === 0 ? "ok" : failed === results.length ? "error" : "partial";
  return finish({ status, leagues: results });
}

/** رسالة خطأ آمنة للسجل: بلا مفاتيح (حماية إضافية إن أعاد مزوّد الطلب كاملاً) */
function safeMessage(e: unknown): string {
  let msg = (e as Error)?.message ?? String(e);
  for (const name of ["API_FOOTBALL_KEY", "API_NINJAS_KEY"]) {
    const v = process.env[name];
    if (v && v.length >= 8) msg = msg.split(v).join("[hidden]");
  }
  return msg.slice(0, 240);
}

type Db = ReturnType<typeof createAdminClient>;

/** خريطة «provider:id» → team.id من teams.external_ref ثم team_refs (المعرّفات الإضافية) */
async function loadTeamMap(db: Db, refs: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (refs.length === 0) return map;
  const { data: teams } = await db.from("teams").select("id, external_ref").in("external_ref", refs);
  for (const t of teams ?? []) map.set(t.external_ref as string, t.id as string);
  const missing = refs.filter((r) => !map.has(r));
  if (missing.length) {
    // team_refs موجود بعد migration 0011 — قبلها يُتجاهل بهدوء
    const { data: extra, error } = await db.from("team_refs").select("ref, team_id").in("ref", missing);
    if (!error) for (const r of extra ?? []) map.set(r.ref as string, r.team_id as string);
  }
  return map;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, "");

/**
 * يربط/ينشئ الفرق غير المربوطة (فقط إن سمح المشرف sync_create_teams):
 * أولاً يبحث عن فريق بنفس الاسم في البطولة بلا مرجع فيربطه، وإلا ينشئ فريقاً جديداً.
 */
async function ensureTeams(db: Db, league: LeagueRow, teams: ProviderTeam[], map: Map<string, string>, result: LeagueSyncResult) {
  const missing = new Map<string, ProviderTeam>();
  for (const t of teams) if (!map.has(t.ref)) missing.set(t.ref, t);
  if (!league.sync_create_teams || missing.size === 0) return;

  const { data: local } = await db.from("teams").select("id, name, external_ref").eq("league_id", league.id).is("external_ref", null);
  const byName = new Map((local ?? []).map((t) => [norm(t.name as string), t.id as string]));

  for (const [ref, t] of missing) {
    const sameName = byName.get(norm(t.name));
    if (sameName) {
      const { error } = await db.from("teams").update({ external_ref: ref }).eq("id", sameName).is("external_ref", null);
      if (!error) {
        map.set(ref, sameName);
        byName.delete(norm(t.name));
        result.linkedTeams = (result.linkedTeams ?? 0) + 1;
        continue;
      }
    }
    const { data } = await db
      .from("teams")
      .insert({ name: t.name.slice(0, 80), external_ref: ref, league_id: league.id, country: league.country, logo_url: t.logo })
      .select("id")
      .single();
    if (data) {
      map.set(ref, data.id as string);
      result.createdTeams = (result.createdTeams ?? 0) + 1;
    }
  }
}

function noteUnmapped(result: LeagueSyncResult, map: Map<string, string>, ...teams: ProviderTeam[]) {
  for (const t of teams) {
    const label = `${t.name} (${t.ref})`;
    if (!map.has(t.ref) && !result.unmappedTeams.includes(label)) result.unmappedTeams.push(label);
  }
}

async function syncLeague(db: Db, league: LeagueRow, fixtures: ProviderFixture[]): Promise<LeagueSyncResult> {
  const result = emptyResult(league.name);
  result.fetched = fixtures.length;
  if (fixtures.length === 0) return result;

  const teamRefs = [...new Set(fixtures.flatMap((f) => [f.home.ref, f.away.ref]))];
  const teamId = await loadTeamMap(db, teamRefs);
  await ensureTeams(db, league, fixtures.flatMap((f) => [f.home, f.away]), teamId, result);

  // المباريات الحالية للبطولة في نافذة المزامنة
  const times = fixtures.map((f) => Date.parse(f.patch.kickoff_at));
  const from = new Date(Math.min(...times) - ADOPT_WINDOW_MS).toISOString();
  const to = new Date(Math.max(...times) + ADOPT_WINDOW_MS).toISOString();
  const { data: existing } = await db
    .from("matches")
    .select("id, home_team_id, away_team_id, kickoff_at, status, minute, home_score, away_score, round, venue, manual_lock, external_ref")
    .eq("league_id", league.id)
    .gte("kickoff_at", from)
    .lte("kickoff_at", to);
  const rows = (existing ?? []) as MatchRow[];
  const byRef = new Map(rows.filter((m) => m.external_ref).map((m) => [m.external_ref!, m]));

  // مباريات بنفس المرجع خارج البطولة (منع التكرار إن نُقلت مباراة بين البطولات)
  const outside = fixtures.map((f) => f.ref).filter((r) => !byRef.has(r));
  if (outside.length) {
    const { data: other } = await db
      .from("matches")
      .select("id, home_team_id, away_team_id, kickoff_at, status, minute, home_score, away_score, round, venue, manual_lock, external_ref")
      .in("external_ref", outside);
    for (const m of (other ?? []) as MatchRow[]) byRef.set(m.external_ref!, m);
  }

  for (const f of fixtures) {
    const home = teamId.get(f.home.ref);
    const away = teamId.get(f.away.ref);
    if (!home || !away) {
      noteUnmapped(result, teamId, f.home, f.away);
      continue;
    }

    const patch = f.patch;
    let match = byRef.get(f.ref);

    // تبنّي مباراة أُدخلت يدوياً (نفس الفريقين وقريبة الموعد) بدل تكرارها
    if (!match) {
      const kickoff = Date.parse(patch.kickoff_at);
      match = rows.find(
        (m) => !m.external_ref && m.home_team_id === home && m.away_team_id === away && Math.abs(Date.parse(m.kickoff_at) - kickoff) <= ADOPT_WINDOW_MS,
      );
      if (match) {
        await db.from("matches").update({ external_ref: f.ref }).eq("id", match.id).is("external_ref", null);
        match.external_ref = f.ref;
        result.adopted++;
      }
    }

    if (match) {
      if (match.manual_lock) {
        result.skippedLocked++;
        continue;
      }
      // غير المعروف لدى المزوّد يُبقي الحالي. الملعب: نملأ الفارغ فقط
      const update = {
        kickoff_at: patch.kickoff_at,
        status: patch.status,
        minute: patch.status === "live" && patch.minute === null ? match.minute : patch.minute,
        home_score: patch.home_score ?? match.home_score,
        away_score: patch.away_score ?? match.away_score,
        venue: match.venue ?? patch.venue,
        round: patch.round ?? match.round,
      };
      const changed =
        Date.parse(match.kickoff_at) !== Date.parse(update.kickoff_at) ||
        match.status !== update.status ||
        match.minute !== update.minute ||
        match.home_score !== update.home_score ||
        match.away_score !== update.away_score ||
        match.round !== update.round ||
        match.venue !== update.venue;
      if (!changed) {
        result.unchanged++;
        continue;
      }
      const { error } = await db
        .from("matches")
        .update({ ...update, synced_at: new Date().toISOString() })
        .eq("id", match.id)
        .eq("manual_lock", false); // إعادة تحقق لحظة الكتابة
      if (!error) result.updated++;
      continue;
    }

    const { error } = await db.from("matches").insert({
      league_id: league.id,
      home_team_id: home,
      away_team_id: away,
      ...patch,
      home_score: patch.home_score ?? 0,
      away_score: patch.away_score ?? 0,
      external_ref: f.ref,
      synced_at: new Date().toISOString(),
    });
    if (!error) result.inserted++;
  }

  return result;
}

/** جدول الترتيب من المزوّد (فقط عند sync_standings) — يستبدل صفوف هذه البطولة بالفرق المربوطة */
async function syncStandings(db: Db, league: LeagueRow, rows: ProviderStanding[], result: LeagueSyncResult): Promise<number> {
  if (rows.length === 0) return 0;
  const teamId = await loadTeamMap(db, [...new Set(rows.map((r) => r.team.ref))]);
  await ensureTeams(db, league, rows.map((r) => r.team), teamId, result);

  const upserts = [];
  for (const r of rows) {
    const team = teamId.get(r.team.ref);
    if (!team) {
      noteUnmapped(result, teamId, r.team);
      continue;
    }
    upserts.push({
      league_id: league.id,
      team_id: team,
      position: r.position,
      played: r.played,
      won: r.won,
      drawn: r.drawn,
      lost: r.lost,
      goals_for: r.goals_for,
      goals_against: r.goals_against,
      points: r.points,
    });
  }
  // صف واحد لكل فريق (البطولات ذات المجموعات قد تكرر)
  const unique = [...new Map(upserts.map((u) => [u.team_id, u])).values()];
  if (unique.length === 0) return 0;
  const { error } = await db.from("standings").upsert(unique, { onConflict: "league_id,team_id" });
  if (error) throw new Error(error.message);
  // إزالة الفرق التي لم تعد في جدول المزوّد لهذه البطولة فقط
  await db
    .from("standings")
    .delete()
    .eq("league_id", league.id)
    .not("team_id", "in", `(${unique.map((u) => u.team_id).join(",")})`);
  return unique.length;
}
