"use client";

import { useActionState, useState } from "react";
import type { ActionState } from "@/app/admin-console/actions";
import { saveStandings } from "@/app/admin-console/content-actions";
import type { StandingRow, Team } from "@/types/database";
import { SubmitRow } from "./ContentForms";
import { useSubmit } from "./useSubmit";

const COLS = [
  { key: "played", label: "لعب" },
  { key: "won", label: "فاز" },
  { key: "drawn", label: "تعادل" },
  { key: "lost", label: "خسر" },
  { key: "goals_for", label: "له" },
  { key: "goals_against", label: "عليه" },
  { key: "points", label: "نقاط" },
] as const;

type Values = Record<string, Partial<Record<(typeof COLS)[number]["key"], string>>>;

const toValues = (rows: StandingRow[]): Values =>
  Object.fromEntries(rows.map((r) => [r.team_id, Object.fromEntries(COLS.map((c) => [c.key, String(r[c.key])]))]));

/**
 * محرر الجدول اليدوي. «نسخ من النتائج» يملأ القيم من المباريات المنتهية المسجّلة في المنصة
 * (نقطة بداية مفيدة، ثم يعدّلها المشرف لتطابق الجدول الرسمي).
 */
export function StandingsEditor({
  leagueId,
  teams,
  manual,
  computed,
}: {
  leagueId: string;
  teams: Team[];
  manual: StandingRow[];
  computed: StandingRow[];
}) {
  const [state, dispatch, pending] = useActionState(saveStandings, {} as ActionState);
  const onSubmit = useSubmit(dispatch);
  const [values, setValues] = useState<Values>(() => toValues(manual));
  const [version, setVersion] = useState(0); // لإعادة رسم الحقول بعد النسخ/المسح

  const set = (teamId: string, key: string, v: string) =>
    setValues((prev) => ({ ...prev, [teamId]: { ...prev[teamId], [key]: v } }));

  const autoPoints = (teamId: string) => {
    const r = values[teamId] ?? {};
    const pts = 3 * Number(r.won || 0) + Number(r.drawn || 0);
    const played = Number(r.won || 0) + Number(r.drawn || 0) + Number(r.lost || 0);
    setValues((prev) => ({ ...prev, [teamId]: { ...prev[teamId], points: String(pts), played: String(played) } }));
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <input type="hidden" name="league_id" value={leagueId} />
      <input type="hidden" name="team_ids" value={teams.map((t) => t.id).join(",")} />

      <div className="flex flex-wrap gap-2 text-sm">
        <button
          type="button"
          onClick={() => {
            setValues(toValues(computed));
            setVersion((v) => v + 1);
          }}
          disabled={computed.length === 0}
          className="rounded-btn bg-surface-2 px-3 py-1.5 font-semibold ring-1 ring-border hover:bg-border disabled:opacity-50"
        >
          نسخ من النتائج المسجّلة ({computed.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setValues({});
            setVersion((v) => v + 1);
          }}
          className="rounded-btn px-3 py-1.5 text-muted ring-1 ring-border hover:text-fg"
        >
          تفريغ الحقول
        </button>
      </div>

      <div className="overflow-x-auto rounded-card border border-border">
        <table key={version} className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted">
              <th scope="col" className="px-3 py-2 text-start">الفريق</th>
              {COLS.map((c) => (
                <th key={c.key} scope="col" className="px-1 py-2">
                  {c.label}
                </th>
              ))}
              <th scope="col" className="px-2 py-2"><span className="sr-only">حساب</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {teams.map((t) => {
              const error = state.errors?.[t.id];
              return (
                <tr key={t.id} className={error ? "bg-live/5" : undefined}>
                  <td className="px-3 py-1.5 font-semibold">
                    {t.name}
                    {error && <p className="text-xs font-normal text-live">{error}</p>}
                  </td>
                  {COLS.map((c) => (
                    <td key={c.key} className="px-1 py-1.5">
                      <input
                        name={`${c.key}_${t.id}`}
                        inputMode="numeric"
                        dir="ltr"
                        aria-label={`${c.label} — ${t.name}`}
                        defaultValue={values[t.id]?.[c.key] ?? ""}
                        onChange={(e) => set(t.id, c.key, e.target.value)}
                        className={`w-14 rounded-badge border bg-bg px-2 py-1 text-center num outline-none focus:border-brand ${c.key === "points" ? "font-bold" : ""} ${error ? "border-live" : "border-border"}`}
                      />
                    </td>
                  ))}
                  <td className="px-2 py-1.5">
                    <button
                      type="button"
                      title="احسب اللعب والنقاط من الفوز/التعادل/الخسارة"
                      onClick={() => {
                        autoPoints(t.id);
                        setVersion((v) => v + 1);
                      }}
                      className="rounded-badge px-2 py-1 text-xs text-muted ring-1 ring-border hover:text-fg"
                    >
                      احسب
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">
        الصف الذي يُترك فيه «لعب» فارغاً لا يظهر في الجدول. الترتيب يُحسب تلقائياً: النقاط ← فارق الأهداف ← الأهداف المسجلة. حفظ جدول فارغ يعيد الموقع للترتيب المحسوب من النتائج.
      </p>
      <SubmitRow pending={pending} state={state} label="حفظ الجدول" />
    </form>
  );
}
