"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";

/**
 * router.refresh() مُنظَّم تحت الضغط:
 * - تجميع: عدة تغييرات متتالية (هدف + دقيقة + حالة) = تحديث واحد.
 * - حدّ أدنى بين تحديثين (minGapMs) — لا «عاصفة» إعادة رسم عند كثرة التغييرات.
 * - التبويب المخفي لا يُحدَّث؛ يُحدَّث مرة واحدة عند العودة إليه إن فاته تغيير.
 */
export function useThrottledRefresh({ debounceMs = 600, minGapMs = 2500 } = {}) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef(0);
  const missed = useRef(false);

  const run = useCallback(() => {
    timer.current = null;
    if (document.visibilityState !== "visible") {
      missed.current = true;
      return;
    }
    last.current = Date.now();
    router.refresh();
  }, [router]);

  const refresh = useCallback(() => {
    if (timer.current) return;
    const wait = Math.max(debounceMs, minGapMs - (Date.now() - last.current));
    timer.current = setTimeout(run, wait);
  }, [debounceMs, minGapMs, run]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && missed.current) {
        missed.current = false;
        refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [refresh]);

  return refresh;
}
