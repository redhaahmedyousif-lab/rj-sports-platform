import type { Match, MatchStatus, StreamServer } from "@/types/database";

const LIVE_STATUSES: MatchStatus[] = ["live", "halftime", "penalties"];

/** المباراة جارية الآن (بما فيها الاستراحة وركلات الترجيح) */
export function isLive(status: MatchStatus) {
  return LIVE_STATUSES.includes(status);
}

/** بدأت المباراة (لدينا نتيجة نعرضها) */
export function hasStarted(status: MatchStatus) {
  return isLive(status) || status === "finished";
}

/** المرحلة الحالية بكلمة واحدة: «الشوط الأول»، «الشوط الثاني»، «وقت إضافي»… */
export function phaseLabel(match: Pick<Match, "status" | "minute">): string | null {
  const m = match.minute ?? 0;
  switch (match.status) {
    case "halftime":
      return "بين الشوطين";
    case "penalties":
      return "ركلات الترجيح";
    case "live":
      if (m > 90) return m > 105 ? "الشوط الإضافي الثاني" : m > 95 ? "الشوط الإضافي الأول" : "الوقت بدل الضائع";
      return m > 45 ? "الشوط الثاني" : "الشوط الأول";
    default:
      return null;
  }
}

/**
 * قواعد «عدم الإزعاج» (دليل الهوية — 07):
 * لا يُعرض أي محتوى تجاري في آخر 10 دقائق، ولا في الوقت بدل الضائع، ولا في ركلات الترجيح.
 * - live والدقيقة ≥ 80 (آخر 10 دقائق + بدل الضائع + الأشواط الإضافية)
 * - live والدقيقة 45 (بدل الضائع للشوط الأول — الدقيقة تتوقف عند 45 حتى صافرة الاستراحة)
 * - ركلات الترجيح
 */
export function isQuietPeriod(match: Pick<Match, "status" | "minute">): boolean {
  if (match.status === "penalties") return true;
  if (match.status !== "live") return false;
  const m = match.minute ?? 0;
  return m >= 80 || m === 45;
}

/** هل يُسمح بالمحتوى التجاري (إعلانات، راعٍ، ترويج) الآن؟ */
export function commercialAllowed(match: Pick<Match, "status" | "minute">): boolean {
  return !isQuietPeriod(match);
}

/** بطاقة الترقية: مرة في الجلسة، بين الشوطين أو بعد صافرة النهاية فقط */
export function isUpgradeMoment(status: MatchStatus): boolean {
  return status === "halftime" || status === "finished";
}

/**
 * سيرفرات المباراة مرتبة: المتاحة أولاً (مستقر ← مزدحم ← متوقف) ثم حسب الأولوية.
 * بدون سيرفرات مسجّلة يُستخدم stream_url القديم كسيرفر رئيسي واحد (توافق مع البيانات السابقة).
 */
const STATUS_ORDER = { stable: 0, busy: 1, down: 2 } as const;

export function matchServers(match: Pick<Match, "id" | "stream_url" | "servers">): StreamServer[] {
  const list = [...(match.servers ?? [])].sort((a, b) => a.priority - b.priority);
  if (list.length === 0 && match.stream_url) {
    return [
      {
        id: `${match.id}-primary`,
        label: "سيرفر 1 · الرئيسي",
        url: match.stream_url,
        quality: "HD",
        commentary: null,
        note: null,
        status: "stable",
        priority: 1,
        premium_only: false,
      },
    ];
  }
  return list;
}

/** السيرفر المقترح للبدء: أول سيرفر غير متوقف ومسموح للمستخدم */
export function pickServer(servers: StreamServer[], isPremium: boolean, exclude: string[] = []): StreamServer | null {
  const usable = servers
    .filter((s) => s.status !== "down" && (isPremium || !s.premium_only) && !exclude.includes(s.id))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.priority - b.priority);
  return usable[0] ?? null;
}

export function hasStream(match: Pick<Match, "id" | "stream_url" | "servers">): boolean {
  return matchServers(match).some((s) => s.status !== "down");
}

export const SERVER_STATUS_LABEL = { stable: "مستقر", busy: "مزدحم", down: "متوقف" } as const;
export const QUALITY_HEIGHT = { FHD: 1080, HD: 720, SD: 480 } as const;

// ---------------- تنبيه الهدف ----------------

export const GOAL_TYPES = ["goal", "penalty_goal", "own_goal"] as const;
export type GoalType = (typeof GOAL_TYPES)[number];

export function isGoalType(type: string): type is GoalType {
  return (GOAL_TYPES as readonly string[]).includes(type);
}

/** التسمية القصيرة في التنبيه: «هدف» / «هدف من جزاء» / «هدف عكسي» */
export const GOAL_LABEL: Record<GoalType, string> = {
  goal: "هدف",
  penalty_goal: "هدف من جزاء",
  own_goal: "هدف عكسي",
};

/** الدقيقة بأرقام لاتينية: 67' أو 90+3' */
export function goalMinute(minute: number, extra?: number | null): string {
  return extra ? `${minute}+${extra}'` : `${minute}'`;
}

/** اسم المسجّل للعرض («—» = لم يُحدَّد اللاعب) */
export function scorerName(player: string | null | undefined): string | null {
  const p = player?.trim();
  return p && p !== "—" ? p : null;
}
