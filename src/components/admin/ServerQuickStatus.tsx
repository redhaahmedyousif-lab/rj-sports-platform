"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { setServerStatus } from "@/app/admin-console/content-actions";
import { SERVER_STATUS_LABEL } from "@/lib/utils/match";
import type { ServerStatus, StreamServer } from "@/types/database";

const ACTIVE: Record<ServerStatus, string> = {
  stable: "bg-brand text-brand-fg",
  busy: "bg-gold text-gold-fg",
  down: "bg-surface-2 text-fg ring-1 ring-live/60",
};

/** حالة السيرفرات بنقرة (لغرفة المباشر) — «متوقف» ينقل المشاهدين تلقائياً للسيرفر التالي */
export function ServerQuickStatus({ servers, manageHref }: { servers: StreamServer[]; manageHref: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (servers.length === 0) {
    return (
      <p className="rounded-btn border border-dashed border-border px-4 py-3 text-xs text-muted">
        لا سيرفرات لهذه المباراة.{" "}
        <Link href={manageHref} className="font-semibold text-info-text hover:underline">
          أضف سيرفراً
        </Link>
      </p>
    );
  }

  return (
    <ul aria-busy={pending} className="space-y-1.5 rounded-card border border-border bg-surface p-3">
      {servers.map((s) => (
        <li key={s.id} className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">
            {s.label} <span className="num text-xs text-muted">{s.quality}</span>
          </span>
          <span role="radiogroup" aria-label={`حالة ${s.label}`} className="flex rounded-full bg-bg p-0.5 ring-1 ring-border">
            {(Object.keys(SERVER_STATUS_LABEL) as ServerStatus[]).map((st) => (
              <button
                key={st}
                type="button"
                role="radio"
                aria-checked={s.status === st}
                disabled={pending}
                onClick={() =>
                  s.status !== st &&
                  start(async () => {
                    const r = await setServerStatus(s.id, st);
                    setError(r.ok ? null : (r.message ?? "تعذّر التنفيذ"));
                  })
                }
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${s.status === st ? ACTIVE[st] : "text-muted hover:text-fg"}`}
              >
                {SERVER_STATUS_LABEL[st]}
              </button>
            ))}
          </span>
        </li>
      ))}
      {error && (
        <li role="alert" className="text-xs text-live">
          {error}
        </li>
      )}
    </ul>
  );
}
