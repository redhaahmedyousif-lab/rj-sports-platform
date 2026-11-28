"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import type { ActionState } from "@/app/admin-console/actions";
import { deleteServer, reorderServers, saveServer, setServerStatus } from "@/app/admin-console/content-actions";
import { SERVER_STATUS_LABEL } from "@/lib/utils/match";
import type { ServerStatus, StreamServer } from "@/types/database";
import { ConfirmDelete } from "./ConfirmDelete";
import { SubmitRow } from "./ContentForms";
import { Field, input } from "./MatchForm";
import { useSubmit } from "./useSubmit";

const STATUS_BTN: Record<ServerStatus, string> = {
  stable: "bg-brand text-brand-fg",
  busy: "bg-gold text-gold-fg",
  down: "bg-surface-2 text-fg ring-1 ring-live/60",
};

/**
 * سيرفرات البث لمباراة: إضافة/تعديل/حذف، ترتيب، وتغيير الحالة بنقرة.
 * «متوقف» يصل للمشاهدين لحظياً فينتقلون تلقائياً للسيرفر التالي.
 */
export function ServersManager({ matchId, servers }: { matchId: string; servers: StreamServer[] }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<ActionState>) =>
    start(async () => {
      const r = await fn();
      setError(r.ok ? null : (r.message ?? "تعذّر التنفيذ"));
    });

  const move = (index: number, dir: -1 | 1) => {
    const ids = servers.map((s) => s.id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    run(() => reorderServers(matchId, ids));
  };

  return (
    <section aria-label="سيرفرات البث" aria-busy={pending} className="space-y-4 rounded-card border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">سيرفرات البث ({servers.length})</h2>
        <p className="text-xs text-muted">الأول = الرئيسي · أول 3 تظهر كشارات في بطاقة المباراة</p>
      </div>

      {servers.length === 0 && (
        <p className="rounded-btn border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
          لا سيرفرات بعد. أضف سيرفراً واحداً على الأقل (رابط HLS ‎.m3u8) ليظهر زر «شاهد الآن».
        </p>
      )}

      <ul className="space-y-2">
        {servers.map((s, i) => (
          <li key={s.id} className="rounded-btn bg-bg/50 ring-1 ring-border">
            <div className="flex flex-wrap items-center gap-3 p-3">
              <div className="flex flex-col">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0 || pending} aria-label="أعلى" className="px-1 text-xs text-muted hover:text-fg disabled:opacity-30">
                  ▲
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === servers.length - 1 || pending} aria-label="أسفل" className="px-1 text-xs text-muted hover:text-fg disabled:opacity-30">
                  ▼
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-bold text-fg">
                  {s.label} <span className="num ms-1 text-xs text-muted">{s.quality}</span>
                  {s.premium_only && <span className="ms-2 rounded-badge bg-gold px-1 text-[10px] font-extrabold text-gold-fg">plus</span>}
                </p>
                <p className="truncate text-xs text-muted" dir="ltr">
                  {s.url}
                </p>
              </div>
              {/* الحالة بنقرة */}
              <div role="radiogroup" aria-label={`حالة ${s.label}`} className="flex rounded-full bg-surface p-0.5 ring-1 ring-border">
                {(Object.keys(SERVER_STATUS_LABEL) as ServerStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    role="radio"
                    aria-checked={s.status === st}
                    disabled={pending}
                    onClick={() => s.status !== st && run(() => setServerStatus(s.id, st))}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${s.status === st ? STATUS_BTN[st] : "text-muted hover:text-fg"}`}
                  >
                    {SERVER_STATUS_LABEL[st]}
                  </button>
                ))}
              </div>
            </div>
            <details className="group border-t border-border">
              <summary className="cursor-pointer list-none px-3 py-2 text-xs font-semibold text-info-text">تعديل السيرفر</summary>
              <div className="space-y-4 p-3 pt-0">
                <ServerForm matchId={matchId} server={s} />
                <ConfirmDelete action={deleteServer} id={s.id} label={s.label} warning="يُزال السيرفر من قائمة المشاهدين فوراً." compact />
              </div>
            </details>
          </li>
        ))}
      </ul>

      {error && (
        <p role="alert" className="text-sm text-live">
          {error}
        </p>
      )}

      <details className="group rounded-btn ring-1 ring-border">
        <summary className="cursor-pointer list-none px-4 py-3 font-bold">＋ سيرفر جديد</summary>
        <div className="border-t border-border p-4">
          <ServerForm matchId={matchId} nextPriority={servers.length + 1} />
        </div>
      </details>
    </section>
  );
}

function ServerForm({ matchId, server, nextPriority = 1 }: { matchId: string; server?: StreamServer; nextPriority?: number }) {
  const [state, dispatch, pending] = useActionState(saveServer, {} as ActionState);
  const ref = useRef<HTMLFormElement>(null);
  const onSubmit = useSubmit(dispatch);
  const err = (k: string) => state.errors?.[k];
  const p = server?.id ?? "new";
  useEffect(() => {
    if (state.ok && !server) ref.current?.reset();
  }, [state, server]);

  return (
    <form ref={ref} onSubmit={onSubmit} className="space-y-3" noValidate>
      <input type="hidden" name="match_id" value={matchId} />
      {server && <input type="hidden" name="id" value={server.id} />}
      <div className="grid gap-3 sm:grid-cols-[1fr_6rem_6rem]">
        <Field label="الاسم" htmlFor={`s-l-${p}`} error={err("label")}>
          <input id={`s-l-${p}`} name="label" defaultValue={server?.label ?? `سيرفر ${nextPriority}`} maxLength={60} className={input(err("label"))} />
        </Field>
        <Field label="الجودة" htmlFor={`s-q-${p}`} error={err("quality")}>
          <select id={`s-q-${p}`} name="quality" defaultValue={server?.quality ?? "HD"} className={input(err("quality"))}>
            <option value="FHD">FHD 1080</option>
            <option value="HD">HD 720</option>
            <option value="SD">SD 480</option>
          </select>
        </Field>
        <Field label="الترتيب" htmlFor={`s-p-${p}`} error={err("priority")}>
          <input id={`s-p-${p}`} name="priority" type="number" min={1} max={99} defaultValue={server?.priority ?? nextPriority} className={input(err("priority"))} />
        </Field>
      </div>
      <Field label="رابط البث (HLS)" htmlFor={`s-u-${p}`} error={err("url")}>
        <input id={`s-u-${p}`} name="url" type="url" dir="ltr" defaultValue={server?.url} placeholder="https://cdn.example.com/live/match/master.m3u8" className={input(err("url"))} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="لغة التعليق" htmlFor={`s-c-${p}`}>
          <input id={`s-c-${p}`} name="commentary" defaultValue={server?.commentary ?? "تعليق عربي"} maxLength={40} className={input()} />
        </Field>
        <Field label="ملاحظة (اختياري)" htmlFor={`s-n-${p}`}>
          <input id={`s-n-${p}`} name="note" defaultValue={server?.note ?? ""} maxLength={80} placeholder="مناسب للبيانات المحدودة" className={input()} />
        </Field>
        <Field label="الحالة" htmlFor={`s-st-${p}`}>
          <select id={`s-st-${p}`} name="status" defaultValue={server?.status ?? "stable"} className={input()}>
            <option value="stable">مستقر</option>
            <option value="busy">مزدحم</option>
            <option value="down">متوقف</option>
          </select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="premium_only" defaultChecked={server?.premium_only ?? false} className="size-4 accent-brand" />
        لمشتركي plus فقط (أولوية FHD)
      </label>
      <SubmitRow pending={pending} state={state} label={server ? "حفظ" : "إضافة السيرفر"} />
    </form>
  );
}
