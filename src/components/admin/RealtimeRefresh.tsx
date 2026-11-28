"use client";

import { useEffect } from "react";
import { useThrottledRefresh } from "@/lib/hooks/useThrottledRefresh";
import { createClient } from "@/lib/supabase/client";

/**
 * يعيد رسم الصفحة عند أي تغيير في الجداول المحددة (Supabase Realtime)،
 * مع تحديث دوري احتياطي — يُستخدم في صفحات لوحة التحكم.
 * مُنظَّم: تغييرات المشرف المتتالية (مثل +1 دقيقة عدة مرات) = تحديث واحد كل ثانيتين على الأكثر.
 */
export function RealtimeRefresh({ tables, fallbackMs = 30_000 }: { tables: string[]; fallbackMs?: number }) {
  const refresh = useThrottledRefresh({ debounceMs: 400, minGapMs: 2000 });
  const key = tables.join(",");

  useEffect(() => {
    const supabase = createClient();
    let channel = supabase.channel(`admin:${key}`);
    for (const table of key.split(",")) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, refresh);
    }
    channel.subscribe();
    const poll = setInterval(refresh, fallbackMs);
    return () => {
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [key, fallbackMs, refresh]);

  return null;
}
