"use client";

import { useEffect, useState } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { ScreenLine } from "@/components/ui/line-icons";

/** شاشة بديلة للمشغّل: عدّ تنازلي قبل الصافرة، أو انتهت، أو لا يتوفر بث */
export function StreamPlaceholder({
  kickoffAt,
  hasStream,
  serversCount = 0,
  finished = false,
}: {
  kickoffAt: string;
  hasStream: boolean;
  serversCount?: number;
  finished?: boolean;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const remaining = now === null ? null : Math.max(0, new Date(kickoffAt).getTime() - now);

  return (
    <div className="relative flex aspect-video w-full flex-col items-center justify-center gap-4 overflow-hidden rounded-card border border-border bg-surface p-4 text-center">
      {/* علامة الشعار بمساحة آمنة x3 فوق مساحة المشغّل */}
      <span className="absolute top-5 start-5 opacity-80">
        <LogoMark size={26} mono="white" />
      </span>
      {finished ? (
        <>
          <p className="font-display text-xl font-extrabold text-fg">انتهت المباراة.. وبدأ الحديث.</p>
          <p className="text-sm text-muted">الأحداث والأرقام كاملة أدناه.</p>
        </>
      ) : hasStream ? (
        <>
          <p className="font-display text-lg font-bold text-fg">الصافرة قريبة.. جهّز مزاجك.</p>
          <Countdown ms={remaining} />
          <p className="text-xs text-muted">
            {serversCount > 1 ? (
              <>
                <span className="num">{serversCount}</span> سيرفرات جاهزة عند الانطلاق ·{" "}
              </>
            ) : null}
            يظهر المشغّل تلقائياً مع الصافرة
          </p>
        </>
      ) : (
        <>
          <ScreenLine size={36} className="text-muted" />
          <p className="font-display font-bold text-fg">لا بث لهذه المباراة</p>
          <p className="text-xs text-muted">تابعها لحظة بلحظة: الأحداث والإحصائيات أدناه.</p>
        </>
      )}
    </div>
  );
}

function Countdown({ ms }: { ms: number | null }) {
  const total = ms === null ? null : Math.floor(ms / 1000);
  const parts =
    total === null
      ? ["--", "--", "--"]
      : [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60].map((n) => String(n).padStart(2, "0"));
  const labels = ["ساعة", "دقيقة", "ثانية"];

  return (
    <div className="flex gap-2.5" role="timer" aria-live="off" dir="ltr">
      {parts.map((value, i) => (
        <div key={labels[i]} className="flex min-w-18 flex-col items-center rounded-btn bg-bg px-3 py-2.5 ring-1 ring-border">
          <span className="num text-3xl font-extrabold text-fg sm:text-4xl">{value}</span>
          <span className="text-[10px] text-muted">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}
