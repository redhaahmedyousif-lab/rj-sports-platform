"use client";

import { useActionState, useState, useTransition } from "react";
import type { ActionState } from "@/app/admin-console/actions";
import { runSyncNow, saveLeagueSync, setMatchLock } from "@/app/admin-console/content-actions";
import type { SyncLeagueRow } from "@/lib/admin/data";
import { NINJAS_FEATURED, NINJAS_LEAGUES, NINJAS_SUGGEST } from "@/lib/sync/catalog";
import { SubmitRow } from "./ContentForms";
import { input } from "./MatchForm";
import { useSubmit } from "./useSubmit";

/** زر «زامن الآن» (كل البطولات المفعّلة أو بطولة واحدة) */
export function SyncNowButton({ leagueId, label = "زامن الآن", disabled }: { leagueId?: string; label?: string; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<ActionState | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending || disabled}
        onClick={() => start(async () => setMsg(await runSyncNow(leagueId)))}
        className="rounded-btn bg-brand px-4 py-2 text-sm font-bold text-brand-fg transition hover:bg-brand-pressed disabled:opacity-50"
      >
        {pending ? "جارٍ الجلب…" : label}
      </button>
      {msg?.message && (
        <span role={msg.ok ? "status" : "alert"} className={`text-xs ${msg.ok ? "text-brand" : "text-live-text"}`}>
          {msg.message}
        </span>
      )}
    </span>
  );
}

/** إعداد مزامنة بطولة: مزوّد واحد لكل بطولة (لا تعارض) */
export function LeagueSyncForm({ league, multiProvider }: { league: SyncLeagueRow; multiProvider: boolean }) {
  const [state, dispatch, pending] = useActionState(saveLeagueSync, {} as ActionState);
  const onSubmit = useSubmit(dispatch);
  const suggestion = league.slug ? NINJAS_SUGGEST[league.slug] : undefined;
  const [provider, setProvider] = useState<string>(league.sync_provider ?? (suggestion && multiProvider ? "api-ninjas" : "api-football"));
  const ninjasValue = league.sync_provider === "api-ninjas" ? (league.sync_external_id ?? "") : (suggestion ?? "");
  const others = NINJAS_LEAGUES.filter((l) => !(l in NINJAS_FEATURED));
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3" noValidate>
      <input type="hidden" name="id" value={league.id} />
      <label className="space-y-1 text-xs">
        <span className="block font-semibold text-body">المزوّد</span>
        <select name="sync_provider" value={provider} onChange={(e) => setProvider(e.target.value)} className={`${input()} w-40`}>
          <option value="api-football">API-Football</option>
          <option value="api-ninjas" disabled={!multiProvider}>
            API Ninjas{multiProvider ? "" : " (بعد 0011)"}
          </option>
        </select>
      </label>
      {provider === "api-ninjas" ? (
        <label key="nj" className="space-y-1 text-xs">
          <span className="block font-semibold text-body">البطولة لدى API Ninjas</span>
          <select name="sync_external_id" defaultValue={ninjasValue} dir="ltr" className={`${input(state.errors?.sync_external_id)} w-56`}>
            <option value="">— اختر —</option>
            <optgroup label="المقترحة">
              {Object.entries(NINJAS_FEATURED).map(([id, name]) => (
                <option key={id} value={id}>
                  {id} — {name}
                </option>
              ))}
            </optgroup>
            <optgroup label="بقية البطولات">
              {others.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </optgroup>
          </select>
          {state.errors?.sync_external_id && <span className="block text-live-text">{state.errors.sync_external_id}</span>}
        </label>
      ) : (
        <label key="af" className="space-y-1 text-xs">
          <span className="block font-semibold text-body">رقم البطولة لدى API-Football</span>
          <input
            name="sync_external_id"
            defaultValue={league.sync_provider === "api-ninjas" ? "" : (league.sync_external_id ?? "")}
            inputMode="numeric"
            dir="ltr"
            placeholder="مثال: 542"
            className={`${input(state.errors?.sync_external_id)} w-36`}
          />
          {state.errors?.sync_external_id && <span className="block text-live-text">{state.errors.sync_external_id}</span>}
        </label>
      )}
      <label className="flex items-center gap-2 pb-2.5 text-sm">
        <input type="checkbox" name="sync_enabled" defaultChecked={league.sync_enabled} className="size-4 accent-brand" />
        مفعّلة
      </label>
      <label className="flex items-center gap-2 pb-2.5 text-sm" title="بدونها تُتجاوز المباريات التي فريقها غير مربوط (لا تكرار للفرق العربية)">
        <input type="checkbox" name="sync_create_teams" defaultChecked={league.sync_create_teams} className="size-4 accent-brand" />
        أنشئ الفرق غير المربوطة
      </label>
      {multiProvider && (
        <label className="flex items-center gap-2 pb-2.5 text-sm" title="يستبدل جدول الترتيب اليدوي لهذه البطولة بجدول المزوّد في كل مزامنة">
          <input type="checkbox" name="sync_standings" defaultChecked={Boolean(league.sync_standings)} className="size-4 accent-brand" />
          زامن جدول الترتيب
        </label>
      )}
      <SubmitRow pending={pending} state={state} label="حفظ" />
    </form>
  );
}

/** قفل/فتح مباراة أمام المزامنة (في صفحة المباراة) */
export function MatchLockToggle({ matchId, locked, synced }: { matchId: string; locked: boolean; synced: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 text-sm">
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${locked ? "bg-info/15 text-info-text" : "bg-surface-2 text-body"}`}>
        {locked ? "مقفلة يدوياً" : "تتبع المزامنة"}
      </span>
      <span className="min-w-0 flex-1 text-xs text-muted">
        {locked
          ? "المزامنة التلقائية لن تغيّر موعدها أو حالتها أو نتيجتها. يُوضع القفل تلقائياً مع أي تعديل يدوي."
          : synced
            ? "المزامنة تحدّث الموعد والحالة والنتيجة. سيرفرات البث والتنبيهات لا تُلمس أبداً."
            : "غير مرتبطة بالمزوّد — تُدار يدوياً بالكامل."}
      </span>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await setMatchLock(matchId, !locked);
            setMsg(r.ok ? null : (r.message ?? "تعذّر التنفيذ"));
          })
        }
        className="rounded-btn px-3 py-1.5 text-xs font-bold text-info-text ring-1 ring-info/50 hover:bg-info/10 disabled:opacity-50"
      >
        {locked ? "اسمح للمزامنة" : "اقفل أمام المزامنة"}
      </button>
      {msg && (
        <span role="alert" className="w-full text-xs text-live-text">
          {msg}
        </span>
      )}
    </div>
  );
}
