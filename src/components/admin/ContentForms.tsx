"use client";

import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/app/admin-console/actions";
import { saveBanner, saveLeague, saveTeam } from "@/app/admin-console/content-actions";
import { BANNER_SLOT_LABEL, LEAGUE_KIND_LABEL } from "@/lib/admin/content-validation";
import type { Banner, League, Team } from "@/types/database";
import { Field, input } from "./MatchForm";
import { useSubmit } from "./useSubmit";

/** نماذج البطولة / الفريق / الإعلان — نفس المكوّن للإضافة (بدون id) والتعديل (مع id) */

function useForm(action: (prev: ActionState, fd: FormData) => Promise<ActionState>, resetOnSuccess: boolean) {
  const [state, dispatch, pending] = useActionState(action, {} as ActionState);
  const ref = useRef<HTMLFormElement>(null);
  const onSubmit = useSubmit(dispatch);
  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return { state, pending, ref, onSubmit, err: (k: string) => state.errors?.[k] };
}

export function SubmitRow({ pending, label, state }: { pending: boolean; label: string; state: ActionState }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="submit" disabled={pending} className="rounded-btn bg-brand px-4 py-2 text-sm font-bold text-brand-fg disabled:opacity-60">
        {pending ? "جارٍ الحفظ…" : label}
      </button>
      {state.message && (
        <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-brand" : "text-live"}`}>
          {state.message}
        </p>
      )}
    </div>
  );
}

// ---------------- البطولة ----------------

export function LeagueForm({ league }: { league?: League }) {
  const { state, pending, ref, onSubmit, err } = useForm(saveLeague, !league);
  const p = league?.id ?? "new";
  return (
    <form ref={ref} onSubmit={onSubmit} className="space-y-3" noValidate>
      {league && <input type="hidden" name="id" value={league.id} />}
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
        <Field label="الاسم" htmlFor={`l-name-${p}`} error={err("name")}>
          <input id={`l-name-${p}`} name="name" defaultValue={league?.name} maxLength={80} className={input(err("name"))} />
        </Field>
        <Field label="الأولوية" htmlFor={`l-pr-${p}`} error={err("priority")}>
          <input id={`l-pr-${p}`} name="priority" type="number" min={1} max={999} defaultValue={league?.priority ?? 100} className={input(err("priority"))} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="الدولة / المنطقة" htmlFor={`l-c-${p}`}>
          <input id={`l-c-${p}`} name="country" defaultValue={league?.country ?? ""} maxLength={60} className={input()} />
        </Field>
        <Field label="النوع" htmlFor={`l-k-${p}`} error={err("kind")}>
          <select id={`l-k-${p}`} name="kind" defaultValue={league?.kind ?? "league"} className={input(err("kind"))}>
            {Object.entries(LEAGUE_KIND_LABEL).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </Field>
        <Field label="الموسم" htmlFor={`l-s-${p}`}>
          <input id={`l-s-${p}`} name="season" defaultValue={league?.season ?? ""} maxLength={20} placeholder="2026-2027" dir="ltr" className={input()} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="الرابط (slug)" htmlFor={`l-sl-${p}`} error={err("slug")} hint="مثال: iraq-stars-league → /leagues/iraq-stars-league">
          <input id={`l-sl-${p}`} name="slug" defaultValue={league?.slug ?? ""} maxLength={60} dir="ltr" className={input(err("slug"))} />
        </Field>
        <Field label="رابط الشعار (اختياري)" htmlFor={`l-logo-${p}`} error={err("logo_url")}>
          <input id={`l-logo-${p}`} name="logo_url" type="url" defaultValue={league?.logo_url ?? ""} dir="ltr" placeholder="https://…" className={input(err("logo_url"))} />
        </Field>
      </div>
      <input type="hidden" name="is_active_present" value="1" />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={league?.is_active ?? true} className="size-4 accent-brand" />
        مفعّلة (تظهر في صفحة البطولات)
      </label>
      <SubmitRow pending={pending} state={state} label={league ? "حفظ" : "إضافة البطولة"} />
    </form>
  );
}

// ---------------- الفريق ----------------

export function TeamForm({ team, leagues }: { team?: Team & { extra_refs?: string[] }; leagues: League[] }) {
  const { state, pending, ref, onSubmit, err } = useForm(saveTeam, !team);
  const p = team?.id ?? "new";
  // كل معرّفات المزوّدين (الأساسي + الإضافية) → حقل لكل مزوّد
  const allRefs = [team?.external_ref, ...(team?.extra_refs ?? [])].filter((r): r is string => Boolean(r));
  const providerId = (prefix: string) => allRefs.find((r) => r.startsWith(prefix))?.slice(prefix.length) ?? "";
  return (
    <form ref={ref} onSubmit={onSubmit} className="space-y-3" noValidate>
      {team && <input type="hidden" name="id" value={team.id} />}
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
        <Field label="الاسم" htmlFor={`t-name-${p}`} error={err("name")}>
          <input id={`t-name-${p}`} name="name" defaultValue={team?.name} maxLength={80} className={input(err("name"))} />
        </Field>
        <Field label="الاختصار" htmlFor={`t-short-${p}`} error={err("short_name")}>
          <input id={`t-short-${p}`} name="short_name" defaultValue={team?.short_name ?? ""} maxLength={4} dir="ltr" placeholder="ZWR" className={input(err("short_name"))} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="البطولة الأساسية" htmlFor={`t-l-${p}`} error={err("league_id")}>
          <select id={`t-l-${p}`} name="league_id" defaultValue={team?.league_id ?? ""} className={input(err("league_id"))}>
            <option value="">— بدون —</option>
            {leagues.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="الدولة" htmlFor={`t-c-${p}`}>
          <input id={`t-c-${p}`} name="country" defaultValue={team?.country ?? ""} maxLength={60} className={input()} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="معرّف الفريق لدى API-Football (اختياري)" htmlFor={`t-ext-${p}`} error={err("external_id")} hint="للمزامنة: يربط الفريق بالمزوّد فتُحدَّث مبارياته بدل تكرارها">
          <input id={`t-ext-${p}`} name="external_id" inputMode="numeric" dir="ltr" placeholder="2541" defaultValue={providerId("api-football:")} className={input(err("external_id"))} />
        </Field>
        <Field label="معرّف الفريق لدى API Ninjas (اختياري)" htmlFor={`t-nj-${p}`} error={err("ninjas_id")} hint="يظهر في سجل المزامنة عند «فرق غير مربوطة»">
          <input id={`t-nj-${p}`} name="ninjas_id" dir="ltr" placeholder="soccer-al-hilal" defaultValue={providerId("api-ninjas:")} className={input(err("ninjas_id"))} />
        </Field>
      </div>
      <Field label="رابط الشعار (اختياري)" htmlFor={`t-logo-${p}`} error={err("logo_url")} hint="https فقط. الصور من Supabase Storage تُحسَّن تلقائياً">
        <input id={`t-logo-${p}`} name="logo_url" type="url" defaultValue={team?.logo_url ?? ""} dir="ltr" placeholder="https://…" className={input(err("logo_url"))} />
      </Field>
      <SubmitRow pending={pending} state={state} label={team ? "حفظ" : "إضافة الفريق"} />
    </form>
  );
}

// ---------------- الإعلان ----------------

export function BannerForm({ banner, toLocal }: { banner?: Banner; toLocal?: { starts?: string; ends?: string } }) {
  const { state, pending, ref, onSubmit, err } = useForm(saveBanner, !banner);
  const p = banner?.id ?? "new";
  return (
    <form ref={ref} onSubmit={onSubmit} className="space-y-3" noValidate>
      {banner && <input type="hidden" name="id" value={banner.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="اسم الإعلان (داخلي)" htmlFor={`b-t-${p}`} error={err("title")}>
          <input id={`b-t-${p}`} name="title" defaultValue={banner?.title} maxLength={80} className={input(err("title"))} />
        </Field>
        <Field label="المكان" htmlFor={`b-s-${p}`} error={err("slot")}>
          <select id={`b-s-${p}`} name="slot" defaultValue={banner?.slot ?? "home-top"} className={input(err("slot"))}>
            {Object.entries(BANNER_SLOT_LABEL).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="رابط الصورة" htmlFor={`b-i-${p}`} error={err("image_url")} hint="المقاس المقترح: 728×90 للأعلى/البيني، 300×250 للجانبي">
        <input id={`b-i-${p}`} name="image_url" type="url" defaultValue={banner?.image_url} dir="ltr" placeholder="https://…/banner.webp" className={input(err("image_url"))} />
      </Field>
      <Field label="رابط النقر (اختياري)" htmlFor={`b-l-${p}`} error={err("link_url")}>
        <input id={`b-l-${p}`} name="link_url" type="url" defaultValue={banner?.link_url ?? ""} dir="ltr" placeholder="https://…" className={input(err("link_url"))} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="الأولوية" htmlFor={`b-p-${p}`} error={err("priority")}>
          <input id={`b-p-${p}`} name="priority" type="number" min={1} max={999} defaultValue={banner?.priority ?? 100} className={input(err("priority"))} />
        </Field>
        <Field label="يبدأ (اختياري)" htmlFor={`b-st-${p}`} error={err("starts_at")}>
          <input id={`b-st-${p}`} name="starts_at" type="datetime-local" dir="ltr" defaultValue={toLocal?.starts} className={input(err("starts_at"))} />
        </Field>
        <Field label="ينتهي (اختياري)" htmlFor={`b-en-${p}`} error={err("ends_at")}>
          <input id={`b-en-${p}`} name="ends_at" type="datetime-local" dir="ltr" defaultValue={toLocal?.ends} className={input(err("ends_at"))} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={banner?.is_active ?? true} className="size-4 accent-brand" />
        مفعّل
      </label>
      <SubmitRow pending={pending} state={state} label={banner ? "حفظ" : "إضافة الإعلان"} />
    </form>
  );
}
