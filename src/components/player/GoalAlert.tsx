"use client";

import { useEffect, useRef, useState } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import { GOAL_LABEL, goalMinute, isGoalType, scorerName, type GoalType } from "@/lib/utils/match";

const SHOW_MS = 6500;

interface Alert {
  id: string;
  type: GoalType;
  team: "home" | "away";
  minute: number;
  extra: number | null;
  player: string | null;
}

/**
 * تنبيه «هدف» داخل المشغّل:
 * - يصل لحظياً عند تسجيل حدث هدف (Supabase Realtime على match_events).
 * - شارة صغيرة في الزاوية العليا المقابلة لشارة LIVE، لا تستقبل النقرات ولا تغطي منتصف الصورة.
 * - محددة المدة (6.5 ثانية) — ليست محتوى تجارياً فلا تُحجب بقواعد «عدم الإزعاج».
 * - «تقليل الحركة»: تظهر وتختفي بلا انزلاق (motion-safe فقط).
 * - النتيجة من الخادم (تتحدث مع router.refresh) بأرقام Saira اللاتينية.
 */
export function GoalAlert({
  matchId,
  homeName,
  awayName,
  homeScore,
  awayScore,
}: {
  matchId: string;
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
}) {
  const [alert, setAlert] = useState<Alert | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`goal:${matchId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "match_events", filter: `match_id=eq.${matchId}` },
        (payload) => {
          const e = payload.new as { id: string; type: string; team: "home" | "away"; minute: number; extra_minute: number | null; player: string | null };
          if (!isGoalType(e.type)) return;
          setAlert({ id: e.id, type: e.type, team: e.team, minute: e.minute, extra: e.extra_minute, player: scorerName(e.player) });
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => setAlert(null), SHOW_MS);
        },
      )
      .subscribe();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      void supabase.removeChannel(channel);
    };
  }, [matchId]);

  if (!alert) return null;
  const teamName = alert.team === "home" ? homeName : awayName;

  return (
    <div
      key={alert.id}
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute top-3 end-3 z-20 w-[min(15rem,42%)] overflow-hidden rounded-btn bg-bg/92 shadow-[0_12px_32px_rgb(0_0_0/0.5)] ring-1 ring-brand/50 motion-safe:animate-[goal-in_320ms_ease-out]"
    >
      <div className="flex items-center gap-2 px-3 pt-2.5">
        <span className="rounded-badge bg-brand px-1.5 py-0.5 font-display text-[11px] font-extrabold text-brand-fg">{GOAL_LABEL[alert.type]}</span>
        <span dir="ltr" className="num ms-auto text-sm font-bold text-brand">
          {goalMinute(alert.minute, alert.extra)}
        </span>
      </div>
      <p className="truncate px-3 pt-1.5 font-display text-sm font-extrabold text-fg">{teamName}</p>
      {alert.player && <p className="truncate px-3 text-xs text-body">{alert.player}</p>}
      <p dir="ltr" className="num px-3 pt-1 pb-2.5 text-center text-2xl leading-none font-extrabold text-fg">
        {awayScore} : {homeScore}
      </p>
      {/* شريط المدة — يتوقف مع «تقليل الحركة» (يبقى ممتلئاً) */}
      <div className="h-0.5 bg-border">
        <div className="h-full origin-right bg-brand motion-safe:animate-[goal-timer_6500ms_linear_forwards]" />
      </div>
    </div>
  );
}
