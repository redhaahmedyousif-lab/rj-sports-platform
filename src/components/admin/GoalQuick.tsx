"use client";

import { useState, useTransition } from "react";
import { sendGoal } from "@/app/admin-console/content-actions";
import { GOAL_LABEL, type GoalType } from "@/lib/utils/match";

/**
 * «هدف!» بنقرتين من غرفة المباشر: اختر الفريق ← (اختياري: النوع، المسجّل، الدقيقة) ← أرسل.
 * يسجَّل كحدث (النتيجة تتحدث تلقائياً) ويظهر للمشاهدين تنبيهاً قصيراً داخل المشغّل.
 */
export function GoalQuick({
  matchId,
  minute,
  homeName,
  awayName,
}: {
  matchId: string;
  minute: number | null;
  homeName: string;
  awayName: string;
}) {
  const [team, setTeam] = useState<"home" | "away" | null>(null);
  const [type, setType] = useState<GoalType>("goal");
  const [player, setPlayer] = useState("");
  const [min, setMin] = useState("");
  const [extra, setExtra] = useState("");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const open = (side: "home" | "away") => {
    setTeam(side);
    setType("goal");
    setPlayer("");
    setMin(String(minute ?? 0));
    setExtra("");
    setMsg(null);
  };

  const submit = () => {
    if (!team) return;
    start(async () => {
      const r = await sendGoal({
        matchId,
        team,
        type,
        minute: Number(min || minute || 0),
        extraMinute: extra ? Number(extra) : null,
        player,
      });
      setMsg({ ok: Boolean(r.ok), text: r.message ?? (r.ok ? "تم" : "تعذّر الإرسال") });
      if (r.ok) setTeam(null);
    });
  };

  return (
    <div className="space-y-3 rounded-btn bg-bg/60 p-3 ring-1 ring-border">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-muted">تنبيه هدف للمشاهدين</p>
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={`text-xs font-semibold ${msg.ok ? "text-brand" : "text-live-text"}`}>
            {msg.text}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {(["home", "away"] as const).map((side) => (
          <button
            key={side}
            type="button"
            disabled={pending}
            onClick={() => (team === side ? setTeam(null) : open(side))}
            aria-pressed={team === side}
            className={`truncate rounded-btn px-3 py-2.5 font-display text-sm font-extrabold transition disabled:opacity-50 ${
              team === side ? "bg-brand text-brand-fg" : "bg-brand/12 text-brand ring-1 ring-brand/40 hover:bg-brand/20"
            }`}
          >
            هدف · {side === "home" ? homeName : awayName}
          </button>
        ))}
      </div>

      {team && (
        <div className="space-y-3">
          <div role="radiogroup" aria-label="نوع الهدف" className="flex flex-wrap gap-1.5">
            {(Object.keys(GOAL_LABEL) as GoalType[]).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={type === t}
                onClick={() => setType(t)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 transition ${
                  type === t ? "bg-info/15 text-info-text ring-info/40" : "text-muted ring-border hover:text-fg"
                }`}
              >
                {GOAL_LABEL[t]}
              </button>
            ))}
          </div>
          {type === "own_goal" && <p className="text-[11px] text-muted">العكسي يُحسب للفريق المختار ({team === "home" ? homeName : awayName}).</p>}
          <div className="grid grid-cols-[1fr_4.5rem_4rem] gap-2">
            <input
              value={player}
              onChange={(e) => setPlayer(e.target.value)}
              maxLength={80}
              placeholder="المسجّل (اختياري)"
              aria-label="اسم المسجّل"
              className="rounded-btn border border-border bg-bg px-3 py-2 text-sm outline-none focus:border-brand"
            />
            <input
              value={min}
              onChange={(e) => setMin(e.target.value.replace(/\D/g, "").slice(0, 3))}
              inputMode="numeric"
              dir="ltr"
              aria-label="الدقيقة"
              className="num rounded-btn border border-border bg-bg px-2 py-2 text-center text-base font-bold outline-none focus:border-brand"
            />
            <input
              value={extra}
              onChange={(e) => setExtra(e.target.value.replace(/\D/g, "").slice(0, 2))}
              inputMode="numeric"
              dir="ltr"
              placeholder="+"
              aria-label="الوقت بدل الضائع (اختياري)"
              className="num rounded-btn border border-border bg-bg px-2 py-2 text-center text-base font-bold outline-none focus:border-brand"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={submit}
              disabled={pending}
              className="flex-1 rounded-btn bg-brand py-2.5 font-display font-extrabold text-brand-fg transition hover:bg-brand-pressed disabled:opacity-60"
            >
              {pending ? "جارٍ الإرسال…" : "أرسل الهدف"}
            </button>
            <button type="button" onClick={() => setTeam(null)} className="rounded-btn px-4 py-2.5 text-sm text-muted ring-1 ring-border hover:text-fg">
              إلغاء
            </button>
          </div>
          <p className="text-[11px] text-muted">تُحدَّث النتيجة تلقائياً. للتراجع: احذف الحدث من صفحة المباراة (تُخصم النتيجة).</p>
        </div>
      )}
    </div>
  );
}
