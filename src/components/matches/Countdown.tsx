"use client";

import { useEffect, useState } from "react";

/**
 * عدّ تنازلي حتى الصافرة بأرقام Saira متساوية العرض (لا «تقفز»).
 * يُعرض «—» حتى يُركَّب في المتصفح (تجنّب اختلاف وقت الخادم/العميل).
 */
export function Countdown({ to, className = "" }: { to: string; className?: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const total = now === null ? null : Math.max(0, Math.floor((new Date(to).getTime() - now) / 1000));
  if (total === 0) return <span className={`num font-bold text-brand ${className}`}>الصافرة الآن</span>;

  const days = total === null ? 0 : Math.floor(total / 86400);
  const parts =
    total === null
      ? ["--", "--", "--"]
      : [Math.floor((total % 86400) / 3600), Math.floor((total % 3600) / 60), total % 60].map((n) => String(n).padStart(2, "0"));

  return (
    <span dir="ltr" className={`num font-bold text-fg ${className}`} aria-live="off">
      {days > 0 && <span className="me-1.5 text-muted">{days}d</span>}
      {parts.join(" : ")}
    </span>
  );
}
