import { LeagueSyncForm, SyncNowButton } from "@/components/admin/SyncControls";
import { requireAdmin } from "@/lib/admin/auth";
import { getSyncOverview } from "@/lib/admin/data";
import { APP_TIMEZONE } from "@/lib/utils/date";

export const metadata = { title: "المزامنة التلقائية" };

const fmt = new Intl.DateTimeFormat("ar-u-nu-latn", { timeZone: APP_TIMEZONE, dateStyle: "short", timeStyle: "short" });

const RUN_STATUS: Record<string, { text: string; cls: string }> = {
  running: { text: "قيد التشغيل", cls: "bg-info/15 text-info-text" },
  ok: { text: "نجحت", cls: "bg-brand/15 text-brand" },
  partial: { text: "جزئية", cls: "bg-gold/15 text-gold" },
  error: { text: "فشلت", cls: "bg-live/15 text-live-text" },
  skipped: { text: "لم تُنفَّذ", cls: "bg-surface-2 text-muted" },
};

interface LeagueStat {
  league: string;
  provider?: string;
  createdTeams?: number;
  linkedTeams?: number;
  standings?: number;
  standingsError?: string;
  inserted: number;
  updated: number;
  adopted: number;
  skippedLocked: number;
  unmappedTeams: string[];
  error?: string;
}

/**
 * المزامنة التلقائية للمباريات والنتائج والترتيب — API-Football + API Ninjas (مزوّد واحد لكل بطولة).
 * القاعدة الذكية: تحدّث الموعد/الحالة/النتيجة فقط، ولا تلمس سيرفرات البث ولا تنبيهات «هدف»
 * ولا أي مباراة مقفلة يدوياً.
 */
export default async function SyncPage() {
  await requireAdmin();
  const overview = await getSyncOverview();
  // وجود المفاتيح فقط (لا تُعرض قيمها أبداً)
  const hasFootball = Boolean(process.env.API_FOOTBALL_KEY);
  const hasNinjas = Boolean(process.env.API_NINJAS_KEY);
  const hasKey = hasFootball || hasNinjas;
  const hasCron = Boolean(process.env.CRON_SECRET);
  const keyFor = (p: string | null) => (p === "api-ninjas" ? hasNinjas : hasFootball);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">المزامنة التلقائية</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            تجلب المواعيد والنتائج (والترتيب اختيارياً) للبطولات المفعّلة فقط، كل بطولة من مزوّد واحد. لا تلمس سيرفرات البث، ولا تنبيهات «هدف»، ولا أي مباراة عدّلها مشرف (تُقفل تلقائياً).
          </p>
        </div>
        <SyncNowButton disabled={!hasKey || !overview} />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <EnvStatus ok={hasFootball} name="API_FOOTBALL_KEY" hint="API-Football: يشمل دوري نجوم العراق (542). الخطة المجانية لا تفتح الموسم الحالي" />
        <EnvStatus ok={hasNinjas} name="API_NINJAS_KEY" hint="API Ninjas: الموسم الحالي مجاناً (السعودي، أبطال آسيا وأفريقيا…). لا يشمل الدوري العراقي" />
        <EnvStatus ok={hasCron} name="CRON_SECRET" hint="يحمي المسار المجدول /api/cron/sync (يومياً 03:00 UTC)" />
      </div>

      {!overview ? (
        <p className="rounded-card border border-gold/40 bg-surface px-4 py-3 text-sm text-body">
          جداول المزامنة غير موجودة بعد — طبّق migration ‎<span dir="ltr">0010_links_sync_ads.sql</span> أولاً.
        </p>
      ) : (
        <>
          {!overview.multiProvider && (
            <p className="rounded-card border border-gold/40 bg-surface px-4 py-3 text-sm text-body">
              مزوّد API Ninjas ومزامنة الترتيب يحتاجان تطبيق migration ‎<span dir="ltr">0011_multi_provider_sync.sql</span>. مزامنة API-Football تعمل كما هي.
            </p>
          )}
          <section className="space-y-2">
            <h2 className="text-lg font-extrabold">البطولات</h2>
            <p className="text-xs text-muted">
              اختر لكل بطولة مزوّداً واحداً: API-Football برقم البطولة (دوري نجوم العراق 542)، أو API Ninjas من القائمة (البطولات المقترحة تُختار تلقائياً). اربط الفرق الموجودة بمعرّفها لدى المزوّد في صفحة الفرق حتى تُحدَّث مبارياتها بدل تكرارها، أو فعّل «أنشئ الفرق غير المربوطة» لبطولة جديدة بلا فرق.
            </p>
            <ul className="divide-y divide-border rounded-card border border-border bg-surface">
              {overview.leagues.map((l) => (
                <li key={l.id} className="space-y-3 px-4 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-fg">{l.name}</span>
                    <span className="text-xs text-muted">{[l.country, l.season].filter(Boolean).join(" · ")}</span>
                    {l.sync_enabled && <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[11px] font-bold text-brand">مفعّلة</span>}
                    {l.sync_provider && (
                      <span dir="ltr" className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-body ring-1 ring-border">
                        {l.sync_provider}:{l.sync_external_id}
                      </span>
                    )}
                    <span className="ms-auto text-xs text-muted">
                      آخر مزامنة: <span className="num">{l.synced_at ? fmt.format(new Date(l.synced_at)) : "—"}</span>
                    </span>
                    {l.sync_enabled && keyFor(l.sync_provider) && <SyncNowButton leagueId={l.id} label="زامنها" />}
                  </div>
                  <LeagueSyncForm league={l} multiProvider={overview.multiProvider} />
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold">آخر العمليات</h2>
            {overview.runs.length === 0 ? (
              <p className="rounded-card border border-dashed border-border px-4 py-8 text-center text-sm text-muted">لم تُنفَّذ أي مزامنة بعد.</p>
            ) : (
              <ul className="divide-y divide-border rounded-card border border-border bg-surface text-sm">
                {overview.runs.map((r) => {
                  const s = RUN_STATUS[r.status] ?? RUN_STATUS.skipped;
                  const leagues = ((r.stats as { leagues?: LeagueStat[] }).leagues ?? []) as LeagueStat[];
                  return (
                    <li key={r.id} className="space-y-1.5 px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${s.cls}`}>{s.text}</span>
                        <span className="text-xs text-muted">{r.trigger === "cron" ? "مجدولة" : "يدوية"}</span>
                        <span className="num ms-auto text-xs text-muted">{fmt.format(new Date(r.started_at))}</span>
                      </div>
                      {r.error && <p className="text-xs text-live-text">{r.error}</p>}
                      {leagues.map((l) => (
                        <p key={l.league} className="text-xs text-body">
                          <b>{l.league}</b>
                          {l.provider && (
                            <span dir="ltr" className="text-muted">
                              {" "}
                              ({l.provider})
                            </span>
                          )}
                          :{" "}
                          {l.error ? (
                            <span className="text-live-text">{l.error}</span>
                          ) : (
                            <>
                              <span className="num">{l.inserted}</span> جديدة · <span className="num">{l.updated}</span> محدّثة ·{" "}
                              <span className="num">{l.adopted}</span> رُبطت · <span className="num">{l.skippedLocked}</span> مقفلة لم تُلمس
                              {Boolean(l.createdTeams) && <> · <span className="num">{l.createdTeams}</span> فريق جديد</>}
                              {Boolean(l.linkedTeams) && <> · <span className="num">{l.linkedTeams}</span> فريق رُبط بالاسم</>}
                              {l.standings !== undefined && <> · <span className="num">{l.standings}</span> صف ترتيب</>}
                              {l.standingsError && <span className="block text-live-text">الترتيب: {l.standingsError}</span>}
                              {l.unmappedTeams.length > 0 && (
                                <span className="block text-gold">فرق غير مربوطة: {l.unmappedTeams.slice(0, 8).join("، ")}</span>
                              )}
                            </>
                          )}
                        </p>
                      ))}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function EnvStatus({ ok, name, hint }: { ok: boolean; name: string; hint: string }) {
  return (
    <div className="rounded-card border border-border bg-surface px-4 py-3">
      <p className="flex items-center gap-2 text-sm font-bold text-fg">
        <span className={`size-2 rounded-full ${ok ? "bg-brand" : "bg-live"}`} aria-hidden />
        <span dir="ltr">{name}</span>
        <span className={`text-xs font-semibold ${ok ? "text-brand" : "text-live-text"}`}>{ok ? "مضبوط" : "غير مضبوط"}</span>
      </p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </div>
  );
}
