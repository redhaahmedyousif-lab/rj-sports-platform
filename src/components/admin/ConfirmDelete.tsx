"use client";

import { useActionState, useState } from "react";
import type { ActionState } from "@/app/admin-console/actions";

/**
 * زر حذف بخطوتين: «حذف» ← رسالة تأكيد تشرح ما سيُحذف ← «نعم، احذف».
 * للعناصر الحساسة (requireText) يجب كتابة الاسم حرفياً قبل تفعيل زر الحذف.
 */
export function ConfirmDelete({
  action,
  id,
  label,
  warning,
  requireText,
  extra,
  compact = false,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  id: string;
  label: string;
  warning?: string;
  requireText?: string;
  extra?: Record<string, string>;
  compact?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(action, {} as ActionState);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const canDelete = !requireText || typed.trim() === requireText.trim();

  if (state.ok) return <span className="text-xs text-brand">{state.message}</span>;

  if (!open) {
    return (
      <span className="inline-flex flex-col items-start gap-1">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`rounded-btn font-bold text-live ring-1 ring-live/40 hover:bg-live/10 ${compact ? "px-2.5 py-1 text-xs" : "px-4 py-2 text-sm"}`}
        >
          حذف
        </button>
        {state.message && (
          <span role="alert" className="text-xs text-live">
            {state.message}
          </span>
        )}
      </span>
    );
  }

  return (
    <form action={dispatch} className="w-full space-y-2 rounded-btn bg-live/5 p-3 ring-1 ring-live/30">
      <input type="hidden" name="id" value={id} />
      {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <p className="text-sm font-bold">حذف «{label}» نهائياً؟</p>
      {warning && <p className="text-xs text-muted">{warning}</p>}
      {requireText && (
        <label className="block space-y-1 text-xs">
          <span>للتأكيد اكتب: <b className="text-fg">{requireText}</b></span>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className="w-full rounded-badge border border-border bg-bg px-2 py-1.5 text-sm outline-none focus:border-live"
            autoComplete="off"
          />
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={!canDelete || pending} className="rounded-btn bg-live px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">
          {pending ? "جارٍ الحذف…" : "نعم، احذف"}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setTyped("");
          }}
          className="rounded-btn px-3 py-1.5 text-xs text-muted hover:text-fg"
        >
          إلغاء
        </button>
        {state.message && !state.ok && (
          <span role="alert" className="text-xs text-live">
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
