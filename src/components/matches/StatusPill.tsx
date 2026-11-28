import type { MatchStatus, StreamServer } from "@/types/database";
import { SERVER_STATUS_LABEL } from "@/lib/utils/match";

/** شارة الحالة (Pill): الأحمر محجوز لـ«مباشر» وحده */
export function StatusPill({ status }: { status: MatchStatus }) {
  const base = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold";
  switch (status) {
    case "live":
    case "penalties":
      return (
        <span className={`${base} bg-live/15 text-live-text`}>
          <span className="live-dot" aria-hidden />
          {status === "penalties" ? "ترجيح" : "مباشر"}
        </span>
      );
    case "halftime":
      return (
        <span className={`${base} bg-live/15 text-live-text`}>
          <span className="live-dot" aria-hidden />
          استراحة
        </span>
      );
    case "scheduled":
      return <span className={`${base} bg-info/15 text-info-text`}>مجدولة</span>;
    case "finished":
      return <span className={`${base} bg-surface-2 text-body`}>انتهت</span>;
    case "postponed":
      return <span className={`${base} bg-surface-2 text-body`}>مؤجلة</span>;
    default:
      return <span className={`${base} bg-surface-2 text-muted line-through`}>ملغاة</span>;
  }
}

const SERVER_STATUS_CLS = { stable: "text-brand", busy: "text-gold", down: "text-muted" } as const;

/** حالة السيرفر بكلمة ولون معاً */
export function ServerStatusText({ status }: { status: StreamServer["status"] }) {
  return <span className={`text-xs font-bold ${SERVER_STATUS_CLS[status]}`}>{SERVER_STATUS_LABEL[status]}</span>;
}

/** أول 3 سيرفرات كشارات داخل البطاقة (الأزرق لاختيار السيرفر) */
export function ServerChips({ servers, max = 3 }: { servers: StreamServer[]; max?: number }) {
  if (servers.length === 0) return null;
  const shown = servers.slice(0, max);
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="سيرفرات البث">
      {shown.map((s, i) => (
        <li
          key={s.id}
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${
            s.status === "down"
              ? "text-muted ring-border line-through"
              : i === 0
                ? "bg-brand/12 text-brand ring-brand/40"
                : "text-body ring-border"
          }`}
        >
          {s.label}
          <span className="num text-[10px] font-bold opacity-80">{s.quality}</span>
        </li>
      ))}
      {servers.length > max && <li className="px-1 py-1 text-[11px] text-muted">+{servers.length - max}</li>}
    </ul>
  );
}
