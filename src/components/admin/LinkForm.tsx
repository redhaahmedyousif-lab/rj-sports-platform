"use client";

import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/app/admin-console/actions";
import { saveLink } from "@/app/admin-console/content-actions";
import { LINK_PLACEMENT_LABEL, LINK_PLATFORM_LABEL } from "@/lib/admin/content-validation";
import type { SiteLink } from "@/types/database";
import { SubmitRow } from "./ContentForms";
import { Field, input } from "./MatchForm";
import { useSubmit } from "./useSubmit";

/** نموذج رابط قناة/شريك — إضافة (بدون link) أو تعديل */
export function LinkForm({ link }: { link?: SiteLink }) {
  const [state, dispatch, pending] = useActionState(saveLink, {} as ActionState);
  const ref = useRef<HTMLFormElement>(null);
  const onSubmit = useSubmit(dispatch);
  const err = (k: string) => state.errors?.[k];
  const p = link?.id ?? "new";
  useEffect(() => {
    if (state.ok && !link) ref.current?.reset();
  }, [state, link]);

  return (
    <form ref={ref} onSubmit={onSubmit} className="space-y-3" noValidate>
      {link && <input type="hidden" name="id" value={link.id} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="المنصة" htmlFor={`k-p-${p}`} error={err("platform")}>
          <select id={`k-p-${p}`} name="platform" defaultValue={link?.platform ?? "telegram"} className={input(err("platform"))}>
            {Object.entries(LINK_PLATFORM_LABEL).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </Field>
        <Field label="الاسم الظاهر" htmlFor={`k-l-${p}`} error={err("label")}>
          <input id={`k-l-${p}`} name="label" defaultValue={link?.label} maxLength={60} placeholder="قناة تليجرام" className={input(err("label"))} />
        </Field>
        <Field label="المكان" htmlFor={`k-pl-${p}`} error={err("placement")}>
          <select id={`k-pl-${p}`} name="placement" defaultValue={link?.placement ?? "partners"} className={input(err("placement"))}>
            {Object.entries(LINK_PLACEMENT_LABEL).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="الرابط" htmlFor={`k-u-${p}`} error={err("url")}>
        <input id={`k-u-${p}`} name="url" type="url" dir="ltr" defaultValue={link?.url} placeholder="https://t.me/…" className={input(err("url"))} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
        <Field label="وصف قصير (اختياري)" htmlFor={`k-d-${p}`}>
          <input id={`k-d-${p}`} name="description" defaultValue={link?.description ?? ""} maxLength={120} placeholder="الأهداف والنتائج لحظة بلحظة" className={input()} />
        </Field>
        <Field label="الترتيب" htmlFor={`k-s-${p}`} error={err("sort")}>
          <input id={`k-s-${p}`} name="sort" type="number" min={1} max={999} defaultValue={link?.sort ?? 100} className={input(err("sort"))} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={link?.is_active ?? true} className="size-4 accent-brand" />
        ظاهر للزوار
      </label>
      <SubmitRow pending={pending} state={state} label={link ? "حفظ" : "إضافة الرابط"} />
    </form>
  );
}
