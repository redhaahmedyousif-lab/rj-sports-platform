"use client";

import { useEffect } from "react";
import { useThrottledRefresh } from "@/lib/hooks/useThrottledRefresh";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";

/**
 * تحديث الصفحة الرئيسية:
 * - مع Supabase: Realtime — أي تغيير يجريه المشرف (نتيجة، دقيقة، حالة) يظهر فوراً.
 * - تحديث دوري احتياطي أثناء وجود مباريات مباشرة.
 * التحديث مُنظَّم (تجميع + حد أدنى بين تحديثين + لا تحديث للتبويب المخفي)
 * حتى لا تتحول كثرة التغييرات أثناء المباريات إلى ضغط على الخادم.
 */
export function LiveRefresher({ enabled, intervalMs = 30_000 }: { enabled: boolean; intervalMs?: number }) {
  const refresh = useThrottledRefresh({ debounceMs: 800, minGapMs: 4000 });

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    const channel = supabase
      .channel("home:matches")
      .on("postgres_changes", { event: "*", schema: "public", table: "matches" }, refresh)
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [refresh]);

  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(refresh, intervalMs);
    return () => clearInterval(id);
  }, [enabled, intervalMs, refresh]);

  return null;
}
