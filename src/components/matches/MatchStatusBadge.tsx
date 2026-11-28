import type { MatchWithRelations } from "@/types/database";

/** حالة المباراة المختصرة في الصفوف: الدقيقة الحية / HT / FT / مؤجلة */
export function MatchStatusBadge({ match }: { match: MatchWithRelations }) {
  switch (match.status) {
    case "live":
      return (
        <span className="flex items-center gap-1.5 text-xs font-bold text-live-text" dir="ltr">
          <span className="live-dot" aria-hidden />
          <span className="num text-sm">{match.minute ?? 0}&apos;</span>
        </span>
      );
    case "halftime":
      return (
        <span className="flex items-center gap-1.5 text-live-text" title="بين الشوطين" dir="ltr">
          <span className="live-dot" aria-hidden />
          <span className="num text-sm font-bold">HT</span>
        </span>
      );
    case "penalties":
      return (
        <span className="flex items-center gap-1.5 text-live-text" title="ركلات الترجيح" dir="ltr">
          <span className="live-dot" aria-hidden />
          <span className="num text-sm font-bold">PEN</span>
        </span>
      );
    case "finished":
      return <span className="num text-sm font-bold text-muted">FT</span>;
    case "postponed":
      return <span className="text-[11px] font-semibold text-body">مؤجلة</span>;
    case "cancelled":
      return <span className="text-[11px] text-muted line-through">ملغاة</span>;
    default:
      return null;
  }
}
