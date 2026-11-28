"use client";

import { useState, useTransition } from "react";
import type { MatchStatus } from "@/types/database";
import { setMatchMinute, setMatchPhase, setMatchScore, type ActionState } from "@/app/admin-console/actions";
import { STATUS_LABEL } from "@/lib/admin/labels";
import { GoalQuick } from "./GoalQuick";

interface Props {
  matchId: string;
  status: MatchStatus;
  minute: number | null;
  homeScore: number;
  awayScore: number;
  homeName: string;
  awayName: string;
}

/** لوحة التحكم المباشر: حالة المباراة، الدقيقة، والنتيجة — كل ضغطة تُنشر فوراً للمتابعين عبر Realtime */
export function LiveControl(props: Props) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editingScore, setEditingScore] = useState(false);

  const run = (fn: () => Promise<ActionState>) =>
    start(async () => {
      const res = await fn();
      setError(res.ok ? null : (res.message ?? "تعذّر التنفيذ"));
    });

  const { matchId, status, minute } = props;
  const live = status === "live";
  const inPlay = live || status === "halftime" || status === "penalties";
  // الألوان: الأخضر للإجراء النشط، الأحمر للإنهاء فقط (الذهبي محجوز لـ plus)
  const phases: { id: string; label: string; show: boolean; cls: string }[] = [
    { id: "kickoff", label: "انطلاق المباراة", show: status === "scheduled" || status === "postponed", cls: "bg-brand text-brand-fg" },
    { id: "halftime", label: "نهاية الشوط الأول", show: live && (minute ?? 0) <= 50, cls: "bg-surface-2 text-fg ring-1 ring-border" },
    { id: "second_half", label: "بداية الشوط الثاني", show: status === "halftime", cls: "bg-brand text-brand-fg" },
    { id: "penalties", label: "ركلات الترجيح", show: live && (minute ?? 0) >= 90, cls: "bg-surface-2 text-fg ring-1 ring-border" },
    { id: "fulltime", label: "صافرة النهاية", show: inPlay, cls: "bg-live text-white" },
    { id: "postpone", label: "تأجيل", show: status === "scheduled", cls: "bg-surface-2 ring-1 ring-border" },
    { id: "reset", label: "إعادة لـ «مجدولة»", show: status === "finished" || status === "postponed" || status === "cancelled", cls: "bg-surface-2 ring-1 ring-border" },
  ];
  const bump = (side: "home" | "away", delta: 1 | -1) => {
    const home = Math.max(0, props.homeScore + (side === "home" ? delta : 0));
    const away = Math.max(0, props.awayScore + (side === "away" ? delta : 0));
    run(() => setMatchScore(matchId, home, away));
  };

  return (
    <section aria-label="التحكم المباشر" aria-busy={pending} className="space-y-5 rounded-card border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-extrabold">
          {inPlay && <span className="live-dot" aria-hidden />}
          التحكم المباشر
        </h2>
        <span data-testid="admin-status" className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_LABEL[status].cls}`}>
          {STATUS_LABEL[status].text}
        </span>
      </div>

      {/* النتيجة */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
        <div className="min-w-0 space-y-1.5">
          <p className="truncate font-display font-bold text-fg">{props.homeName}</p>
          {inPlay && <ScoreBump onPlus={() => bump("home", 1)} onMinus={() => bump("home", -1)} disabled={pending} />}
        </div>
        {editingScore ? (
          <form
            className="flex items-center gap-2"
            dir="ltr"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              run(async () => {
                const r = await setMatchScore(matchId, Number(fd.get("home")), Number(fd.get("away")));
                if (r.ok) setEditingScore(false);
                return r;
              });
            }}
          >
            <input name="away" type="number" min={0} max={99} defaultValue={props.awayScore} aria-label={`أهداف ${props.awayName}`} className="w-14 rounded-btn border border-border bg-bg py-2 text-center text-xl font-bold" />
            <span>-</span>
            <input name="home" type="number" min={0} max={99} defaultValue={props.homeScore} aria-label={`أهداف ${props.homeName}`} className="w-14 rounded-btn border border-border bg-bg py-2 text-center text-xl font-bold" />
            <button type="submit" className="rounded-btn bg-brand px-3 py-2 text-sm font-bold text-brand-fg">حفظ</button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setEditingScore(true)}
            title="تصحيح النتيجة يدوياً"
            data-testid="admin-score"
            dir="ltr"
            className="rounded-card bg-surface-2 px-5 py-2 text-4xl font-extrabold num ring-1 ring-border hover:ring-brand"
          >
            {props.awayScore} : {props.homeScore}
          </button>
        )}
        <div className="min-w-0 space-y-1.5">
          <p className="truncate font-display font-bold text-fg">{props.awayName}</p>
          {inPlay && <ScoreBump onPlus={() => bump("away", 1)} onMinus={() => bump("away", -1)} disabled={pending} />}
        </div>
      </div>
      <p className="-mt-3 text-center text-[11px] text-muted">الأفضل تسجيل الهدف كحدث (يحدّث النتيجة تلقائياً). ±1 للتصحيح السريع، أو اضغط النتيجة للتعديل</p>

      {/* تنبيه الهدف — أثناء اللعب فقط (لا بين الشوطين، ولا ركلات الترجيح: لا تُضاف للنتيجة) */}
      {live && (
        <GoalQuick matchId={matchId} minute={minute} homeName={props.homeName} awayName={props.awayName} />
      )}

      {/* الدقيقة */}
      {live && (
        <div className="flex items-center justify-center gap-2">
          <MinuteButton label="−1" onClick={() => run(() => setMatchMinute(matchId, Math.max(0, (minute ?? 0) - 1)))} />
          <span data-testid="admin-minute" className="min-w-20 rounded-btn bg-bg py-2 text-center text-2xl font-extrabold num text-brand ring-1 ring-border">
            {minute ?? 0}&apos;
          </span>
          <MinuteButton label="+1" onClick={() => run(() => setMatchMinute(matchId, Math.min(130, (minute ?? 0) + 1)))} />
          <MinuteButton label="+5" onClick={() => run(() => setMatchMinute(matchId, Math.min(130, (minute ?? 0) + 5)))} />
        </div>
      )}

      {/* الحالة */}
      <div className="flex flex-wrap justify-center gap-2">
        {phases
          .filter((p) => p.show)
          .map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={pending}
              onClick={() => run(() => setMatchPhase(matchId, p.id))}
              className={`rounded-btn px-4 py-2.5 text-sm font-bold transition hover:brightness-110 disabled:opacity-50 ${p.cls}`}
            >
              {p.label}
            </button>
          ))}
      </div>

      {error && (
        <p role="alert" className="text-center text-sm text-live">
          {error}
        </p>
      )}
    </section>
  );
}

function MinuteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`الدقيقة ${label}`} className="rounded-btn bg-surface-2 px-3 py-2 font-bold num ring-1 ring-border hover:bg-border">
      {label}
    </button>
  );
}

function ScoreBump({ onPlus, onMinus, disabled }: { onPlus: () => void; onMinus: () => void; disabled: boolean }) {
  return (
    <span className="inline-flex gap-1" dir="ltr">
      <button type="button" onClick={onMinus} disabled={disabled} aria-label="هدف أقل" className="rounded-badge px-2 py-0.5 text-xs font-bold text-muted ring-1 ring-border hover:text-fg disabled:opacity-50">
        −1
      </button>
      <button type="button" onClick={onPlus} disabled={disabled} aria-label="هدف إضافي" className="rounded-badge bg-brand/12 px-2 py-0.5 text-xs font-bold text-brand ring-1 ring-brand/40 hover:bg-brand/20 disabled:opacity-50">
        +1
      </button>
    </span>
  );
}
