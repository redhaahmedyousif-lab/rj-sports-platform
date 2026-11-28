// أنواع البيانات المطابقة لمخطط Supabase (supabase/migrations/0001_init.sql)
// لاحقاً يمكن توليدها تلقائياً: npx supabase gen types typescript

export type MatchStatus =
  | "scheduled"
  | "live"
  | "halftime"
  | "penalties"
  | "finished"
  | "postponed"
  | "cancelled";

export type LeagueKind = "league" | "cup" | "continental" | "international";

export interface League {
  id: string;
  name: string;
  country: string | null;
  logo_url: string | null;
  priority: number;
  /** معرّف نصي للرابط /leagues/<slug> (0006_content.sql) */
  slug?: string | null;
  season?: string | null;
  kind?: LeagueKind;
  is_active?: boolean;
}

export interface Team {
  id: string;
  name: string;
  short_name: string | null;
  logo_url: string | null;
  country?: string | null;
  /** البطولة الأساسية للفريق (لتصفية القوائم) */
  league_id?: string | null;
  /** مرجع المزوّد للمزامنة «api-football:123» (0010) */
  external_ref?: string | null;
}

export interface Match {
  id: string;
  league_id: string;
  home_team_id: string;
  away_team_id: string;
  kickoff_at: string; // ISO
  status: MatchStatus;
  minute: number | null;
  home_score: number;
  away_score: number;
  venue: string | null;
  round: string | null;
  stream_url: string | null;
  is_featured: boolean;
  /** بطاقة المنتهية (0007) */
  summary?: string | null;
  highlights_url?: string | null;
  replay_url?: string | null;
  /** سيرفرات البث (0007) — مرتبة حسب الأولوية */
  servers?: StreamServer[];
  /** المزامنة (0010): مرجع المزوّد + قفل التعديل اليدوي */
  external_ref?: string | null;
  manual_lock?: boolean;
}

/** المباراة مع بيانات الدوري والفريقين (نتيجة الـ join) */
export interface MatchWithRelations extends Match {
  league: League;
  home_team: Team;
  away_team: Team;
}

export interface Profile {
  id: string;
  full_name: string | null;
  role: "user" | "admin";
  is_premium: boolean;
  premium_until: string | null;
}

// ---------------- تفاصيل المباراة ----------------

export type TeamSide = "home" | "away";

export type MatchEventType =
  | "goal"
  | "own_goal"
  | "penalty_goal"
  | "penalty_missed"
  | "yellow_card"
  | "second_yellow"
  | "red_card"
  | "substitution"
  | "var";

export interface MatchEvent {
  id: string;
  match_id: string;
  minute: number;
  extra_minute: number | null; // الوقت بدل الضائع: 45+2
  type: MatchEventType;
  team: TeamSide;
  player: string;
  /** صانع الهدف، أو اللاعب الخارج في التبديل */
  secondary_player: string | null;
  detail: string | null; // مثال: "إلغاء هدف — تسلل"
}

/** الإحصائيات بصيغة [المضيف, الضيف] */
export interface MatchStats {
  possession?: [number, number];
  xg?: [number, number];
  shots?: [number, number];
  shots_on_target?: [number, number];
  big_chances?: [number, number];
  corners?: [number, number];
  passes?: [number, number];
  pass_accuracy?: [number, number];
  fouls?: [number, number];
  yellow_cards?: [number, number];
  red_cards?: [number, number];
  offsides?: [number, number];
  saves?: [number, number];
}

export type PlayerPosition = "GK" | "DF" | "MF" | "FW";

export interface LineupPlayer {
  number: number;
  name: string;
  position: PlayerPosition;
  captain?: boolean;
  rating?: number | null;
}

export interface TeamLineup {
  formation: string; // "4-3-3"
  coach: string | null;
  /** بالترتيب: الحارس ثم الخطوط من الخلف للأمام (يمين → يسار داخل كل خط) */
  starting: LineupPlayer[];
  substitutes: LineupPlayer[];
}

export interface MatchLineups {
  home: TeamLineup;
  away: TeamLineup;
}

export interface MatchDetails extends MatchWithRelations {
  stats: MatchStats;
  lineups: MatchLineups | null;
  events: MatchEvent[];
}

// ---------------- المحتوى (0006_content.sql) ----------------

export interface NewsItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  body: string | null;
  image_url: string | null;
  published_at: string | null;
  league_id: string | null;
  match_id: string | null;
  author_name: string | null;
  is_published: boolean;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

export interface NewsWithLeague extends NewsItem {
  league: Pick<League, "id" | "name" | "slug"> | null;
}

export interface StandingRow {
  league_id: string;
  team_id: string;
  position?: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goals_for: number;
  goals_against: number;
  points: number;
}

export interface StandingWithTeam extends StandingRow {
  position: number;
  team: Team;
}

export const BANNER_SLOTS = ["home-top", "home-inline", "home-sidebar", "match-top", "match-sidebar", "news", "player"] as const;
export type BannerSlot = (typeof BANNER_SLOTS)[number];

export interface Banner {
  id: string;
  slot: BannerSlot;
  title: string;
  image_url: string;
  link_url: string | null;
  priority: number;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
}

// ---------------- سيرفرات البث (0007_stream_servers.sql) ----------------

export type ServerQuality = "FHD" | "HD" | "SD";
export type ServerStatus = "stable" | "busy" | "down";

export interface StreamServer {
  id: string;
  match_id?: string;
  label: string;
  url: string;
  quality: ServerQuality;
  commentary: string | null;
  note: string | null;
  status: ServerStatus;
  priority: number;
  premium_only: boolean;
}

// ---------------- الروابط والمزامنة والإعلانات (0010_links_sync_ads.sql) ----------------

export const LINK_PLATFORMS = ["telegram", "whatsapp", "x", "instagram", "youtube", "tiktok", "facebook", "snapchat", "website", "partner"] as const;
export type LinkPlatform = (typeof LINK_PLATFORMS)[number];
export const LINK_PLACEMENTS = ["partners", "footer", "header"] as const;
export type LinkPlacement = (typeof LINK_PLACEMENTS)[number];

export interface SiteLink {
  id: string;
  platform: LinkPlatform;
  label: string;
  description: string | null;
  url: string;
  placement: LinkPlacement;
  sort: number;
  is_active: boolean;
}

export type AdMode = "house" | "adsense" | "off";

export interface AdPlacement {
  slot: BannerSlot;
  mode: AdMode;
  adsense_slot: string | null;
}

export interface SyncRun {
  id: string;
  trigger: "cron" | "manual";
  status: "running" | "ok" | "partial" | "error" | "skipped";
  started_at: string;
  finished_at: string | null;
  stats: Record<string, unknown>;
  error: string | null;
}
