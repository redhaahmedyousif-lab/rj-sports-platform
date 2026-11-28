"use client";

import { useActionState, useState } from "react";
import type { ActionState } from "@/app/admin-console/actions";
import { saveAdPlacement } from "@/app/admin-console/content-actions";
import type { AdPlacement } from "@/types/database";
import { useSubmit } from "./useSubmit";

const MODES = [
  { id: "house", label: "بانرات اللوحة" },
  { id: "adsense", label: "Google AdSense" },
  { id: "off", label: "إيقاف" },
] as const;

/** وضع مكان إعلاني: بانرات اللوحة / وحدة AdSense / إيقاف */
export function AdPlacementForm({ placement, label, adsenseReady }: { placement: AdPlacement; label: string; adsenseReady: boolean }) {
  const [state, dispatch, pending] = useActionState(saveAdPlacement, {} as ActionState);
  const [mode, setMode] = useState(placement.mode);
  const onSubmit = useSubmit(dispatch);
  const isPlayer = placement.slot === "player";

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm" noValidate>
      <input type="hidden" name="slot" value={placement.slot} />
      <span className="min-w-44 flex-1 font-semibold text-fg">{label}</span>
      <select
        name="mode"
        value={mode}
        onChange={(e) => setMode(e.target.value as AdPlacement["mode"])}
        aria-label={`وضع ${label}`}
        className="rounded-btn border border-border bg-bg px-3 py-2 text-sm"
      >
        {MODES.filter((m) => !(isPlayer && m.id === "adsense")).map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}
          </option>
        ))}
      </select>
      {mode === "adsense" && (
        <input
          name="adsense_slot"
          defaultValue={placement.adsense_slot ?? ""}
          inputMode="numeric"
          dir="ltr"
          placeholder="data-ad-slot"
          aria-label="رقم وحدة AdSense"
          className={`w-40 rounded-btn border bg-bg px-3 py-2 text-sm ${state.errors?.adsense_slot ? "border-live" : "border-border"}`}
        />
      )}
      <button type="submit" disabled={pending} className="rounded-btn bg-surface-2 px-4 py-2 text-xs font-bold ring-1 ring-border hover:bg-border disabled:opacity-50">
        {pending ? "…" : "حفظ"}
      </button>
      {mode === "adsense" && !adsenseReady && <span className="w-full text-xs text-gold">أضف NEXT_PUBLIC_ADSENSE_CLIENT في متغيرات البيئة — حتى ذلك تظهر بانرات اللوحة.</span>}
      {state.message && (
        <span role={state.ok ? "status" : "alert"} className={`w-full text-xs ${state.ok ? "text-brand" : "text-live-text"}`}>
          {state.message}
        </span>
      )}
    </form>
  );
}
