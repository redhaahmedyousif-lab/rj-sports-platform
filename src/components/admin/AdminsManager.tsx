"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { ActionState } from "@/app/admin-console/actions";
import { promoteAdmin, revokeAdmin } from "@/app/admin-console/content-actions";
import { SubmitRow } from "./ContentForms";
import { Field, input } from "./MatchForm";
import { useSubmit } from "./useSubmit";

/** إضافة مشرف بالإيميل (الحساب يجب أن يكون مسجّلاً) */
export function PromoteAdminForm() {
  const [state, dispatch, pending] = useActionState(promoteAdmin, {} as ActionState);
  const ref = useRef<HTMLFormElement>(null);
  const onSubmit = useSubmit(dispatch);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} onSubmit={onSubmit} className="space-y-3" noValidate>
      <Field label="إيميل الحساب" htmlFor="admin-email" error={state.errors?.email} hint="يجب أن يكون الشخص قد سجّل في الموقع مرة واحدة على الأقل.">
        <input id="admin-email" name="email" type="email" dir="ltr" autoComplete="off" placeholder="name@example.com" className={input(state.errors?.email)} />
      </Field>
      <SubmitRow pending={pending} state={state} label="أضف كمشرف" />
    </form>
  );
}

/** سحب الصلاحية بخطوتين (تأكيد صريح) */
export function RevokeAdminButton({ email, isSelf }: { email: string; isSelf: boolean }) {
  const [state, dispatch, pending] = useActionState(revokeAdmin, {} as ActionState);
  const [open, setOpen] = useState(false);

  if (isSelf) return <span className="text-xs text-muted">أنت</span>;
  if (state.ok) return <span className="text-xs text-brand">{state.message}</span>;

  if (!open) {
    return (
      <span className="inline-flex flex-col items-end gap-1">
        <button type="button" onClick={() => setOpen(true)} className="rounded-btn px-3 py-1.5 text-xs font-bold text-live-text ring-1 ring-live/40 hover:bg-live/10">
          سحب الصلاحية
        </button>
        {state.message && (
          <span role="alert" className="text-xs text-live-text">
            {state.message}
          </span>
        )}
      </span>
    );
  }

  return (
    <form action={dispatch} className="flex flex-wrap items-center justify-end gap-2 rounded-btn bg-live/5 p-2 ring-1 ring-live/30">
      <input type="hidden" name="email" value={email} />
      <span className="text-xs">سحب صلاحية المشرف من {email}؟ يبقى حسابه كمستخدم عادي.</span>
      <button type="submit" disabled={pending} className="rounded-btn bg-live px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">
        {pending ? "…" : "نعم، اسحب"}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="rounded-btn px-2 py-1.5 text-xs text-muted hover:text-fg">
        إلغاء
      </button>
    </form>
  );
}
