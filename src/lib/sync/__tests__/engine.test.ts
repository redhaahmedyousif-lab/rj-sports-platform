import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProviderFixture, SyncProvider } from "../types";

/**
 * اختبار المحرك على قاعدة بيانات وهمية في الذاكرة — بدون شبكة أو مفاتيح حقيقية.
 * يتحقق من قواعد الحماية: المقفلة لا تُلمس، النتيجة غير المعروفة لا تُصفَّر، لا تكرار،
 * لا كتابة في سيرفرات البث أو الأحداث، والمفتاح لا يظهر في السجل.
 */

type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {};
const writes: string[] = []; // كل جدول كُتب فيه

vi.mock("server-only", () => ({}));

class Query {
  private filters: ((r: Row) => boolean)[] = [];
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private payload: Row | Row[] | null = null;
  private one = false;
  private conflict: string[] = [];
  constructor(private table: string) {}
  select() {
    return this;
  }
  insert(p: Row | Row[]) {
    this.op = "insert";
    this.payload = p;
    return this;
  }
  update(p: Row) {
    this.op = "update";
    this.payload = p;
    return this;
  }
  upsert(p: Row[], o?: { onConflict?: string }) {
    this.op = "upsert";
    this.payload = p;
    this.conflict = (o?.onConflict ?? "id").split(",");
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  eq(c: string, v: unknown) {
    this.filters.push((r) => r[c] === v);
    return this;
  }
  is(c: string, v: unknown) {
    this.filters.push((r) => (r[c] ?? null) === v);
    return this;
  }
  in(c: string, vs: unknown[]) {
    this.filters.push((r) => vs.includes(r[c]));
    return this;
  }
  not(c: string, op: string, v: unknown) {
    if (op === "is") this.filters.push((r) => (r[c] ?? null) !== v);
    if (op === "in") {
      const list = String(v).replace(/[()]/g, "").split(",");
      this.filters.push((r) => !list.includes(String(r[c])));
    }
    return this;
  }
  gte(c: string, v: string) {
    this.filters.push((r) => String(r[c]) >= v);
    return this;
  }
  lte(c: string, v: string) {
    this.filters.push((r) => String(r[c]) <= v);
    return this;
  }
  limit() {
    return this;
  }
  order() {
    return this;
  }
  maybeSingle() {
    this.one = true;
    return this;
  }
  single() {
    return this.maybeSingle();
  }
  then<T>(resolve: (v: { data: unknown; error: { message: string; code?: string } | null }) => T) {
    return Promise.resolve(resolve(this.run()));
  }
  private run(): { data: unknown; error: { message: string; code?: string } | null } {
    if (!(this.table in tables)) return { data: null, error: { message: `relation ${this.table} does not exist`, code: "42P01" } };
    const rows = tables[this.table];
    const match = (r: Row) => this.filters.every((f) => f(r));
    if (this.op !== "select") writes.push(this.table);
    switch (this.op) {
      case "select": {
        const out = rows.filter(match).map((r) => ({ ...r }));
        return { data: this.one ? (out[0] ?? null) : out, error: null };
      }
      case "insert": {
        const list: Row[] = (Array.isArray(this.payload) ? this.payload : [this.payload!]).map((p) => ({ id: crypto.randomUUID(), ...p }));
        for (const r of list) {
          if (r.external_ref && rows.some((x) => x.external_ref === r.external_ref)) return { data: null, error: { message: "duplicate", code: "23505" } };
        }
        rows.push(...list);
        return { data: this.one ? list[0] : list, error: null };
      }
      case "update": {
        for (const r of rows.filter(match)) Object.assign(r, this.payload);
        return { data: null, error: null };
      }
      case "upsert": {
        for (const p of this.payload as Row[]) {
          const hit = rows.find((r) => this.conflict.every((c) => r[c] === p[c]));
          if (hit) Object.assign(hit, p);
          else rows.push({ ...p });
        }
        return { data: null, error: null };
      }
      case "delete": {
        tables[this.table] = rows.filter((r) => !match(r));
        return { data: null, error: null };
      }
    }
  }
}

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: (t: string) => new Query(t) }) }));

let fixtures: ProviderFixture[] = [];
const fake: SyncProvider = {
  id: "api-ninjas",
  label: "API Ninjas",
  envKey: "API_NINJAS_KEY",
  validateLeagueId: () => true,
  fetchFixtures: async () => fixtures,
  fetchStandings: async () => [
    { team: { ref: "api-ninjas:hil", name: "Al Hilal", logo: null }, position: 1, played: 11, won: 10, drawn: 0, lost: 1, goals_for: 32, goals_against: 9, points: 30 },
  ],
};
vi.mock("../providers", () => ({ getProvider: (id: string) => (id === "api-ninjas" ? fake : null) }));

const { runSync } = await import("../engine");

const LEAGUE = "league-1";
const NAMES: Record<string, string> = { hil: "Al Hilal", nsr: "Al Nassr", ahl: "Al Ahli" };
const fx = (ref: string, home: string, away: string, kickoff: string, over: Partial<ProviderFixture["patch"]> = {}): ProviderFixture => ({
  ref: `api-ninjas:${ref}`,
  home: { ref: `api-ninjas:${home}`, name: NAMES[home], logo: null },
  away: { ref: `api-ninjas:${away}`, name: NAMES[away], logo: null },
  patch: { kickoff_at: kickoff, status: "scheduled", minute: null, home_score: 0, away_score: 0, round: null, venue: null, ...over },
});

beforeEach(() => {
  writes.length = 0;
  process.env.API_NINJAS_KEY = "test-key-should-never-appear-123456";
  tables.sync_runs = [];
  tables.leagues = [
    { id: LEAGUE, name: "دوري روشن", kind: "league", priority: 1, country: "السعودية", season: "2026-2027", sync_provider: "api-ninjas", sync_external_id: "saudiproleague", sync_enabled: true, sync_create_teams: true, sync_standings: true },
  ];
  tables.teams = [{ id: "t-hil", name: "Al Hilal", league_id: LEAGUE, external_ref: null as string | null }];
  tables.team_refs = [{ ref: "api-ninjas:nsr", team_id: "t-nsr-existing" }];
  tables.teams.push({ id: "t-nsr-existing", name: "النصر", league_id: LEAGUE, external_ref: "api-football:2939" });
  tables.matches = [
    // مباراة مقفلة يدوياً (أُرسل منها «هدف») — يجب ألا تُلمس
    { id: "m-locked", league_id: LEAGUE, home_team_id: "t-hil", away_team_id: "t-nsr-existing", kickoff_at: "2026-11-20T15:00:00.000Z", status: "live", minute: 70, home_score: 2, away_score: 1, round: null, venue: "ملعب المملكة", manual_lock: true, external_ref: "api-ninjas:g-locked" },
    // مباراة جارية غير مقفلة — النتيجة لدى المزوّد «للمشتركين» (null) فلا تُصفَّر
    { id: "m-live", league_id: LEAGUE, home_team_id: "t-nsr-existing", away_team_id: "t-hil", kickoff_at: "2026-11-27T15:00:00.000Z", status: "live", minute: 30, home_score: 1, away_score: 0, round: null, venue: null, manual_lock: false, external_ref: "api-ninjas:g-live" },
  ];
  tables.standings = [];
  tables.stream_servers = [{ id: "s1", match_id: "m-live", url: "https://cdn/live.m3u8" }];
  tables.match_events = [{ id: "e1", match_id: "m-locked", type: "goal" }];
  fixtures = [
    fx("g-locked", "hil", "nsr", "2026-11-20T15:00:00.000Z", { status: "finished", minute: 90, home_score: 0, away_score: 0 }),
    fx("g-live", "nsr", "hil", "2026-11-27T15:00:00.000Z", { status: "live", minute: null, home_score: null, away_score: null }),
    fx("g-new", "hil", "ahl", "2026-11-30T17:00:00.000Z"),
  ];
});

describe("sync engine (multi-provider)", () => {
  it("respects manual locks, keeps unknown scores, links teams without duplicates", async () => {
    const s = await runSync({ trigger: "manual" });
    expect(s.status).toBe("ok");
    const r = s.leagues[0];
    expect(r).toMatchObject({ provider: "api-ninjas", skippedLocked: 1, updated: 0, unchanged: 1, inserted: 1, linkedTeams: 1, createdTeams: 1, standings: 1 });

    const locked = tables.matches.find((m) => m.id === "m-locked")!;
    expect(locked).toMatchObject({ status: "live", home_score: 2, away_score: 1, minute: 70 }); // لم تُلمس
    const live = tables.matches.find((m) => m.id === "m-live")!;
    expect(live).toMatchObject({ home_score: 1, away_score: 0, minute: 30 }); // لم تُصفَّر

    // الهلال رُبط بالاسم (لم يُكرَّر)، والنصر عبر team_refs، والأهلي أُنشئ مرة واحدة
    expect(tables.teams.filter((t) => t.name === "Al Hilal")).toHaveLength(1);
    expect(tables.teams.find((t) => t.id === "t-hil")!.external_ref).toBe("api-ninjas:hil");
    expect(tables.teams.filter((t) => t.external_ref === "api-ninjas:ahl")).toHaveLength(1);

    // لا كتابة أبداً في سيرفرات البث أو الأحداث (تنبيهات «هدف»)
    expect(writes).not.toContain("stream_servers");
    expect(writes).not.toContain("match_events");
    expect(tables.stream_servers).toHaveLength(1);
    expect(tables.match_events).toHaveLength(1);

    // السجل لا يحوي المفتاح
    expect(JSON.stringify(tables.sync_runs)).not.toContain(process.env.API_NINJAS_KEY);
    expect(tables.standings).toEqual([expect.objectContaining({ league_id: LEAGUE, team_id: "t-hil", position: 1, points: 30 })]);
  });

  it("is idempotent: a second run inserts nothing new", async () => {
    await runSync({ trigger: "manual" });
    const before = tables.matches.length;
    tables.sync_runs.forEach((r) => (r.status = "ok"));
    const s = await runSync({ trigger: "manual" });
    expect(tables.matches.length).toBe(before);
    expect(s.leagues[0].inserted).toBe(0);
    expect(s.leagues[0].createdTeams).toBeUndefined();
  });

  it("reports a missing key without failing other leagues or leaking anything", async () => {
    delete process.env.API_NINJAS_KEY;
    const s = await runSync({ trigger: "manual" });
    expect(s.status).toBe("error");
    expect(s.leagues[0].error).toBe("API_NINJAS_KEY غير مضبوط");
    expect(tables.matches).toHaveLength(2);
  });

  it("updates an unlocked finished match from the provider", async () => {
    fixtures = [fx("g-live", "nsr", "hil", "2026-11-27T15:00:00.000Z", { status: "finished", minute: 90, home_score: 3, away_score: 1 })];
    const s = await runSync({ trigger: "cron" });
    expect(s.leagues[0].updated).toBe(1);
    expect(tables.matches.find((m) => m.id === "m-live")).toMatchObject({ status: "finished", home_score: 3, away_score: 1, minute: 90 });
  });
});
