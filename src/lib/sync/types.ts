import type { MatchStatus } from "@/types/database";

/** المزوّدون المدعومون — كل بطولة تُزامَن من مزوّد واحد فقط */
export type ProviderId = "api-football" | "api-ninjas";
export const PROVIDERS: ProviderId[] = ["api-football", "api-ninjas"];

/**
 * الحقول التي تحدّثها المزامنة فقط — لا بث ولا مميزة ولا ملخص ولا إحصائيات ولا أحداث.
 * النتيجة/الدقيقة = null تعني «غير معروفة لدى المزوّد» (مثلاً المباراة الجارية في الخطة المجانية):
 * المحرك يُبقي القيمة الحالية ولا يصفّرها.
 */
export interface MatchPatch {
  kickoff_at: string;
  status: MatchStatus;
  minute: number | null;
  home_score: number | null;
  away_score: number | null;
  round: string | null;
  venue: string | null;
}

export interface ProviderTeam {
  /** المرجع الكامل «provider:id» */
  ref: string;
  name: string;
  logo: string | null;
}

/** مباراة بصيغة موحّدة بين المزوّدين */
export interface ProviderFixture {
  ref: string;
  home: ProviderTeam;
  away: ProviderTeam;
  patch: MatchPatch;
}

/** صف ترتيب بصيغة موحّدة */
export interface ProviderStanding {
  team: ProviderTeam;
  position: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goals_for: number;
  goals_against: number;
  points: number;
}

export interface ProviderLeague {
  externalId: string;
  season: string | null;
}

export interface SyncProvider {
  id: ProviderId;
  label: string;
  envKey: string;
  /** المعرّف المقبول للبطولة لدى المزوّد */
  validateLeagueId(id: string): boolean;
  fetchFixtures(league: ProviderLeague, key: string): Promise<ProviderFixture[]>;
  fetchStandings(league: ProviderLeague, key: string): Promise<ProviderStanding[]>;
}
