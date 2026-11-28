"use client";

import { useEffect, useState } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import { UsersLine } from "@/components/ui/line-icons";

/**
 * عدد المشاهدين الآن — حقيقي عبر Supabase Realtime Presence (كل صفحة مباراة مفتوحة = مشاهد).
 * لا يُعرض شيء قبل وصول أول عدد.
 */
export function ViewersNow({ matchId }: { matchId: string }) {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    const key = crypto.randomUUID();
    const channel = supabase.channel(`watch:${matchId}`, { config: { presence: { key } } });
    channel
      .on("presence", { event: "sync" }, () => setCount(Object.keys(channel.presenceState()).length))
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void channel.track({ at: Date.now() });
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [matchId]);

  if (!count) return null;
  const label = count >= 1000 ? `${(count / 1000).toFixed(count >= 10_000 ? 0 : 1)} ألف` : String(count);
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted">
      <UsersLine size={14} />
      <span className="num font-bold text-body">{label}</span> يشاهدون الآن
    </span>
  );
}
