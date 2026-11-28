"use client";

import { useActionState, useState } from "react";
import type { ActionState } from "@/app/admin-console/actions";
import { saveNews } from "@/app/admin-console/content-actions";
import { slugify } from "@/lib/admin/content-validation";
import type { League, NewsItem } from "@/types/database";
import { SubmitRow } from "./ContentForms";
import { Field, input } from "./MatchForm";
import { useSubmit } from "./useSubmit";

export interface MatchOption {
  id: string;
  label: string;
}

/** نموذج إضافة/تعديل خبر. النص عادي (بدون HTML): سطر فارغ = فقرة جديدة */
export function NewsForm({
  news,
  leagues,
  matches,
  publishedLocal,
}: {
  news?: NewsItem;
  leagues: League[];
  matches: MatchOption[];
  publishedLocal?: string;
}) {
  const [state, dispatch, pending] = useActionState(saveNews, {} as ActionState);
  const onSubmit = useSubmit(dispatch);
  const err = (k: string) => state.errors?.[k];
  const [title, setTitle] = useState(news?.title ?? "");
  const [slug, setSlug] = useState(news?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(news));

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {news && <input type="hidden" name="id" value={news.id} />}

      <Field label="العنوان" htmlFor="n-title" error={err("title")}>
        <input
          id="n-title"
          name="title"
          value={title}
          maxLength={160}
          onChange={(e) => {
            setTitle(e.target.value);
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
          className={input(err("title"))}
        />
      </Field>

      <Field label="الرابط (slug)" htmlFor="n-slug" error={err("slug")} hint={slug ? `/news/${slug}` : "يُولَّد من العنوان تلقائياً"}>
        <input
          id="n-slug"
          name="slug"
          value={slug}
          maxLength={120}
          onChange={(e) => {
            setSlug(e.target.value);
            setSlugTouched(true);
          }}
          className={input(err("slug"))}
        />
      </Field>

      <Field label="الملخص (يظهر في القائمة)" htmlFor="n-excerpt">
        <textarea id="n-excerpt" name="excerpt" defaultValue={news?.excerpt ?? ""} maxLength={300} rows={2} className={input()} />
      </Field>

      <Field label="نص الخبر" htmlFor="n-body" error={err("body")} hint="نص عادي — اترك سطراً فارغاً بين الفقرات">
        <textarea id="n-body" name="body" defaultValue={news?.body ?? ""} rows={12} className={input(err("body"))} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="صورة الخبر (اختياري)" htmlFor="n-image" error={err("image_url")}>
          <input id="n-image" name="image_url" type="url" dir="ltr" defaultValue={news?.image_url ?? ""} placeholder="https://…" className={input(err("image_url"))} />
        </Field>
        <Field label="الكاتب (اختياري)" htmlFor="n-author">
          <input id="n-author" name="author_name" defaultValue={news?.author_name ?? ""} maxLength={60} className={input()} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="البطولة المرتبطة" htmlFor="n-league" error={err("league_id")}>
          <select id="n-league" name="league_id" defaultValue={news?.league_id ?? ""} className={input(err("league_id"))}>
            <option value="">— عام —</option>
            {leagues.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="المباراة المرتبطة" htmlFor="n-match" error={err("match_id")}>
          <select id="n-match" name="match_id" defaultValue={news?.match_id ?? ""} className={input(err("match_id"))}>
            <option value="">— بدون —</option>
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="موعد النشر" htmlFor="n-pub" error={err("published_at")} hint="فارغ = الآن. موعد مستقبلي = نشر مجدول">
          <input id="n-pub" name="published_at" type="datetime-local" dir="ltr" defaultValue={publishedLocal} className={input(err("published_at"))} />
        </Field>
      </div>

      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="is_published" defaultChecked={news?.is_published ?? true} className="size-4 accent-brand" />
          منشور (غير المؤشر = مسودة)
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="is_pinned" defaultChecked={news?.is_pinned ?? false} className="size-4 accent-brand" />
          تثبيت في الأعلى
        </label>
      </div>

      <div className="border-t border-border pt-4">
        <SubmitRow pending={pending} state={state} label={news ? "حفظ التعديلات" : "نشر الخبر"} />
      </div>
    </form>
  );
}
