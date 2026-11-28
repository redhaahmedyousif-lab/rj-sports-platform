"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StreamServer } from "@/types/database";
import { QUALITY_HEIGHT, SERVER_STATUS_LABEL, pickServer } from "@/lib/utils/match";
import { GoalAlert } from "./GoalAlert";
import { VideoPlayer } from "./VideoPlayer";

const AUTO_KEY = "gm_auto_switch";
const NOTICE_MS = 4500;
const PING_TIMEOUT_MS = 4000;
const PING_EVERY_MS = 30_000;

const STATUS_CLS = { stable: "text-brand", busy: "text-gold", down: "text-muted" } as const;

/** رقم السيرفر من اسمه للإشعار: «سيرفر 2 · احتياطي» → «سيرفر 2» */
const shortName = (label: string) => label.split("·")[0].trim();

/**
 * تجربة المشاهدة: المشغّل + «اختر سيرفر المشاهدة» (دليل الهوية — 06).
 * - كل سيرفر بجودته وزمن استجابته (يُقاس في متصفح المشاهد) ولغة التعليق وحالته بكلمة ولون.
 * - التبديل يحافظ على موضع المشاهدة دون إعادة تحميل الصفحة.
 * - تبديل تلقائي عند التقطّع مع إشعار واضح: «نقلناك إلى سيرفر 2.. ولم يفُتك شيء.»
 */
export function WatchPanel({
  servers,
  title,
  isLive,
  isPremium,
  allowAds,
  sponsor,
  goal,
}: {
  servers: StreamServer[];
  title: string;
  isLive: boolean;
  isPremium: boolean;
  allowAds: boolean;
  sponsor: { title: string; link_url: string | null } | null;
  /** بيانات تنبيه الهدف داخل المشغّل */
  goal?: { matchId: string; homeName: string; awayName: string; homeScore: number; awayScore: number };
}) {
  const [currentId, setCurrentId] = useState<string | null>(() => pickServer(servers, isPremium)?.id ?? null);
  const [autoSwitch, setAutoSwitch] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [latency, setLatency] = useState<Record<string, number | null>>({});
  const tried = useRef<string[]>([]);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const current = servers.find((s) => s.id === currentId) ?? null;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(AUTO_KEY);
      if (saved !== null) setAutoSwitch(saved === "1");
    } catch {
      /* التخزين غير متاح — يبقى الافتراضي */
    }
  }, []);

  const flash = useCallback((text: string) => {
    setNotice(text);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), NOTICE_MS);
  }, []);
  useEffect(() => () => void (noticeTimer.current && clearTimeout(noticeTimer.current)), []);

  const select = useCallback(
    (server: StreamServer, reason?: "auto") => {
      setCurrentId(server.id);
      flash(reason === "auto" ? `نقلناك إلى ${shortName(server.label)}.. ولم يفُتك شيء.` : `تشاهد الآن من ${shortName(server.label)}`);
    },
    [flash],
  );

  /** تعثّر السيرفر الحالي → البديل التالي (إن كان التبديل التلقائي مفعّلاً) */
  const onFailover = useCallback(() => {
    if (!autoSwitch || !currentId) return false;
    tried.current = [...new Set([...tried.current, currentId])];
    const next = pickServer(servers, isPremium, tried.current);
    if (!next) {
      tried.current = [];
      return false;
    }
    select(next, "auto");
    return true;
  }, [autoSwitch, currentId, isPremium, select, servers]);

  // لا سيرفر محدد بعد (أُضيف سيرفر أثناء المشاهدة أو حُذف الحالي) → اختيار الأنسب
  useEffect(() => {
    if (!current) setCurrentId(pickServer(servers, isPremium)?.id ?? null);
  }, [current, servers, isPremium]);

  // المشرف أوقف السيرفر الحالي (يصل لحظياً) → انتقال تلقائي
  useEffect(() => {
    if (current?.status === "down" && autoSwitch) {
      const next = pickServer(servers, isPremium, [current.id]);
      if (next) select(next, "auto");
    }
  }, [current, autoSwitch, isPremium, select, servers]);

  // زمن الاستجابة: طلب خفيف لكل سيرفر من متصفح المشاهد (لا يختار بالتخمين)
  useEffect(() => {
    let cancelled = false;
    const ping = async () => {
      const results = await Promise.all(
        servers.map(async (s) => {
          if (s.status === "down") return [s.id, null] as const;
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), PING_TIMEOUT_MS);
          const t0 = performance.now();
          try {
            await fetch(s.url, { mode: "no-cors", cache: "no-store", signal: ctrl.signal });
            return [s.id, Math.round(performance.now() - t0)] as const;
          } catch {
            return [s.id, null] as const;
          } finally {
            clearTimeout(timer);
          }
        }),
      );
      if (!cancelled) setLatency(Object.fromEntries(results));
    };
    void ping();
    const id = setInterval(() => document.visibilityState === "visible" && void ping(), PING_EVERY_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [servers]);

  const toggleAuto = () => {
    setAutoSwitch((v) => {
      try {
        localStorage.setItem(AUTO_KEY, v ? "0" : "1");
      } catch {
        /* تجاهل */
      }
      return !v;
    });
  };

  const sorted = useMemo(() => [...servers].sort((a, b) => a.priority - b.priority), [servers]);

  return (
    <div className="space-y-4">
      {current ? (
        <VideoPlayer
          src={current.url}
          title={title}
          isLive={isLive}
          isPremium={isPremium}
          allowAds={allowAds}
          sponsor={sponsor}
          onFailover={onFailover}
          notice={notice}
          overlay={goal && isLive ? <GoalAlert {...goal} /> : null}
        />
      ) : (
        <div className="grid aspect-video place-items-center rounded-card border border-border bg-surface p-6 text-center">
          <div className="space-y-2">
            <p className="font-display text-lg font-bold text-fg">السيرفرات متوقفة مؤقتاً</p>
            <p className="text-sm text-muted">نعيدها خلال لحظات.. تابع الأحداث أدناه.</p>
          </div>
        </div>
      )}

      {sorted.length > 0 && (
        <section aria-labelledby="servers-h" className="rounded-card border border-border bg-surface p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="servers-h" className="text-lg font-extrabold">
                اختر سيرفر المشاهدة
              </h2>
              <p className="text-xs text-muted">اختر الأنسب لشبكتك.</p>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-body">
              تبديل تلقائي عند التقطّع
              <button
                type="button"
                role="switch"
                aria-checked={autoSwitch}
                onClick={toggleAuto}
                className={`relative h-6 w-11 rounded-full transition ${autoSwitch ? "bg-brand" : "bg-border"}`}
              >
                <span className={`absolute top-0.5 size-5 rounded-full bg-fg transition-all ${autoSwitch ? "start-0.5" : "start-[22px]"}`} />
              </button>
            </label>
          </div>

          <ul role="radiogroup" aria-label="سيرفرات البث" className="space-y-2">
            {sorted.map((s) => {
              const active = s.id === currentId;
              const locked = s.premium_only && !isPremium;
              const down = s.status === "down";
              const ms = latency[s.id];
              return (
                <li key={s.id}>
                  {locked ? (
                    <Link
                      href="/subscribe"
                      className="grid grid-cols-[1.25rem_1fr_auto] items-center gap-3 rounded-btn px-3.5 py-3 opacity-80 ring-1 ring-border hover:ring-gold/50 sm:grid-cols-[1.25rem_1fr_5.5rem_4rem_4rem]"
                    >
                      <span className="size-4 rounded-full ring-1 ring-border" aria-hidden />
                      <ServerName server={s} />
                      <span className="num hidden text-sm font-bold text-fg sm:block" dir="ltr">
                        {s.quality} {QUALITY_HEIGHT[s.quality]}
                      </span>
                      <span className="hidden sm:block" />
                      <span className="rounded-badge bg-gold px-1.5 py-0.5 text-center font-display text-[11px] font-extrabold text-gold-fg">plus</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={down}
                      onClick={() => {
                        tried.current = [];
                        select(s);
                      }}
                      className={`grid w-full grid-cols-[1.25rem_1fr_auto] items-center gap-3 rounded-btn px-3.5 py-3 text-start ring-1 transition sm:grid-cols-[1.25rem_1fr_5.5rem_4rem_4rem] ${
                        active ? "bg-brand/10 ring-brand/60" : down ? "cursor-not-allowed opacity-60 ring-border" : "ring-border hover:bg-surface-2 hover:ring-info/50"
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`grid size-4 place-items-center rounded-full ring-2 ${active ? "ring-brand" : "ring-border"}`}
                      >
                        {active && <span className="size-2 rounded-full bg-brand" />}
                      </span>
                      <ServerName server={s} />
                      <span className="num hidden text-sm font-bold text-fg sm:block" dir="ltr">
                        {s.quality} {QUALITY_HEIGHT[s.quality]}
                      </span>
                      <span className="num hidden text-sm text-muted sm:block" dir="ltr">
                        {down || ms == null ? "—" : `${ms} ms`}
                      </span>
                      <span className={`text-xs font-bold ${STATUS_CLS[s.status]}`}>{SERVER_STATUS_LABEL[s.status]}</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-muted">سيرفرٌ يتعثّر؟ البديل جاهز قبل أن يفوتك الهدف.</p>
        </section>
      )}
    </div>
  );
}

function ServerName({ server }: { server: StreamServer }) {
  return (
    <span className="min-w-0">
      <span className="block truncate font-display text-sm font-bold text-fg">{server.label}</span>
      <span className="block truncate text-xs text-muted">
        {[server.commentary, server.note].filter(Boolean).join(" · ") || "—"}
        <span className="num sm:hidden" dir="ltr">
          {" "}
          · {server.quality}
        </span>
      </span>
    </span>
  );
}
