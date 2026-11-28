import { BANNER_SLOTS, LINK_PLACEMENTS, LINK_PLATFORMS, type BannerSlot, type LeagueKind, type LinkPlacement, type LinkPlatform } from "@/types/database";
import { zonedInputToIso } from "@/lib/utils/zoned-time";
import type { FieldErrors } from "./validation";

/**
 * التحقق من نماذج المحتوى في لوحة التحكم (البطولات، الفرق، الأخبار، البانرات، الترتيب).
 * دوال صرفة (بدون قاعدة بيانات) حتى تُختبر بسهولة — التحقق النهائي يتم في الخادم قبل الحفظ.
 */

type Result<T> = { ok: true; data: T } | { ok: false; errors: FieldErrors };
type FormLike = { get(name: string): FormDataEntryValue | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const str = (v: FormDataEntryValue | null | undefined) => (typeof v === "string" ? v.trim() : "");
const optUuid = (v: string) => (v ? v : null);

export const LEAGUE_KINDS: LeagueKind[] = ["league", "cup", "continental", "international"];
export const LEAGUE_KIND_LABEL: Record<LeagueKind, string> = {
  league: "دوري",
  cup: "كأس",
  continental: "بطولة قارية",
  international: "منتخبات",
};

export const BANNER_SLOT_LABEL: Record<BannerSlot, string> = {
  "home-top": "الرئيسية — أعلى",
  "home-inline": "الرئيسية — بين الدوريات",
  "home-sidebar": "الرئيسية — الشريط الجانبي",
  "match-top": "صفحة المباراة — أعلى",
  "match-sidebar": "صفحة المباراة — جانبي",
  news: "صفحات الأخبار",
  player: "داخل المشغّل — شارة راعٍ صغيرة (نص فقط)",
};

/** رابط https فقط (يمنع javascript: و http). null إذا كان فارغاً، false إذا كان غير صالح */
export function httpsUrl(value: string, max = 2000): string | null | false {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || value.length > max) return false;
    return url.toString();
  } catch {
    return false;
  }
}

/** slug إنجليزي للبطولات: a-z و 0-9 و "-" */
export const LEAGUE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** slug للأخبار: يسمح بالحروف العربية (الروابط تُرمَّز تلقائياً) */
export const NEWS_SLUG = /^[\p{L}\p{N}]+(-[\p{L}\p{N}]+)*$/u;

/** توليد slug من العنوان: "الزوراء يفوز 4-1!" → "الزوراء-يفوز-4-1" */
export function slugify(title: string, max = 80): string {
  return title
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "") // التشكيل والتطويل
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}

// ---------------- البطولات ----------------

export interface LeagueInput {
  name: string;
  country: string | null;
  priority: number;
  slug: string | null;
  season: string | null;
  kind: LeagueKind;
  logo_url: string | null;
  is_active: boolean;
}

export function parseLeagueForm(fd: FormLike): Result<LeagueInput> {
  const errors: FieldErrors = {};
  const name = str(fd.get("name")).slice(0, 80);
  const priority = Number(str(fd.get("priority")) || 100);
  const slug = str(fd.get("slug")).toLowerCase();
  const kind = (str(fd.get("kind")) || "league") as LeagueKind;
  const logo = httpsUrl(str(fd.get("logo_url")));

  if (name.length < 2) errors.name = "أدخل اسم البطولة";
  if (!Number.isInteger(priority) || priority < 1 || priority > 999) errors.priority = "رقم بين 1 و 999";
  if (slug && (!LEAGUE_SLUG.test(slug) || slug.length > 60)) errors.slug = "أحرف إنجليزية صغيرة وأرقام و - فقط";
  if (!LEAGUE_KINDS.includes(kind)) errors.kind = "نوع غير صحيح";
  if (logo === false) errors.logo_url = "رابط https فقط";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      name,
      country: str(fd.get("country")).slice(0, 60) || null,
      priority,
      slug: slug || null,
      season: str(fd.get("season")).slice(0, 20) || null,
      kind,
      logo_url: logo || null,
      // checkbox غير المؤشر لا يُرسل؛ is_active_present يميّز «غير مؤشر» عن «غير موجود في النموذج»
      is_active: fd.get("is_active_present") ? fd.get("is_active") === "on" : true,
    },
  };
}

// ---------------- الفرق ----------------

export interface TeamInput {
  name: string;
  short_name: string | null;
  logo_url: string | null;
  country: string | null;
  league_id: string | null;
  /**
   * معرّفات الفريق لدى المزوّدين بصيغة «provider:id» (مرتبة: API-Football ثم API Ninjas).
   * undefined = النموذج لا يحتوي الحقول فلا يغيّرها.
   */
  refs?: string[];
}

/**
 * توزيع معرّفات الفريق: معرّف أساسي في teams.external_ref والبقية في team_refs.
 * يُبقي الأساسي الحالي إن بقي مطلوباً (لا يكسر ربطاً قائماً)، وإلا أول معرّف مطلوب.
 */
export function planTeamRefs(currentPrimary: string | null | undefined, desired: string[]): { primary: string | null; extras: string[] } {
  const unique = [...new Set(desired)];
  const primary = currentPrimary && unique.includes(currentPrimary) ? currentPrimary : (unique[0] ?? null);
  return { primary, extras: unique.filter((r) => r !== primary) };
}

const NINJAS_TEAM_ID = /^[a-z0-9][a-z0-9_.-]{1,79}$/;

export function parseTeamForm(fd: FormLike): Result<TeamInput> {
  const errors: FieldErrors = {};
  const name = str(fd.get("name")).slice(0, 80);
  const short = str(fd.get("short_name")).toUpperCase().slice(0, 4);
  const logo = httpsUrl(str(fd.get("logo_url")));
  const league = str(fd.get("league_id"));

  if (name.length < 2) errors.name = "أدخل اسم الفريق";
  if (short && !/^[A-Z0-9]{2,4}$/.test(short)) errors.short_name = "2-4 أحرف إنجليزية";
  if (logo === false) errors.logo_url = "رابط https فقط";
  if (league && !UUID.test(league)) errors.league_id = "بطولة غير صحيحة";
  // معرّفات المزوّدين: API-Football رقم «api-football:<رقم>»، وAPI Ninjas نص مثل soccer-al-hilal
  const extRaw = fd.get("external_id");
  const ext = str(extRaw);
  if (ext && !/^\d{1,9}$/.test(ext)) errors.external_id = "أرقام فقط";
  const ninjasRaw = fd.get("ninjas_id");
  const ninjas = str(ninjasRaw).toLowerCase().replace(/^api-ninjas:/, "");
  if (ninjas && !NINJAS_TEAM_ID.test(ninjas)) errors.ninjas_id = "معرّف مثل soccer-al-hilal (أحرف إنجليزية وأرقام وشرطات)";
  const hasRefs = extRaw !== null || ninjasRaw !== null;
  const refs = [ext ? `api-football:${ext}` : null, ninjas ? `api-ninjas:${ninjas}` : null].filter((r): r is string => Boolean(r));

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      name,
      short_name: short || null,
      logo_url: logo || null,
      country: str(fd.get("country")).slice(0, 60) || null,
      league_id: optUuid(league),
      ...(hasRefs ? { refs } : {}),
    },
  };
}

// ---------------- الأخبار ----------------

export interface NewsInput {
  title: string;
  slug: string;
  excerpt: string | null;
  body: string | null;
  image_url: string | null;
  published_at: string;
  league_id: string | null;
  match_id: string | null;
  author_name: string | null;
  is_published: boolean;
  is_pinned: boolean;
}

export function parseNewsForm(fd: FormLike, now = new Date()): Result<NewsInput> {
  const errors: FieldErrors = {};
  const title = str(fd.get("title")).slice(0, 160);
  const slug = (str(fd.get("slug")) || slugify(title)).slice(0, 120);
  const body = str(fd.get("body")).slice(0, 20000);
  const image = httpsUrl(str(fd.get("image_url")));
  const league = str(fd.get("league_id"));
  const match = str(fd.get("match_id"));
  const publishedRaw = str(fd.get("published_at"));
  const published = publishedRaw ? zonedInputToIso(publishedRaw) : now.toISOString();

  if (title.length < 5) errors.title = "العنوان قصير جداً (5 أحرف على الأقل)";
  if (!slug || !NEWS_SLUG.test(slug)) errors.slug = "الرابط: حروف وأرقام تفصلها - فقط";
  if (body.length < 20) errors.body = "اكتب نص الخبر (20 حرفاً على الأقل)";
  if (image === false) errors.image_url = "رابط الصورة يجب أن يبدأ بـ https://";
  if (league && !UUID.test(league)) errors.league_id = "بطولة غير صحيحة";
  if (match && !UUID.test(match)) errors.match_id = "معرّف المباراة غير صحيح";
  if (!published) errors.published_at = "تاريخ النشر غير صحيح";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      title,
      slug,
      excerpt: str(fd.get("excerpt")).slice(0, 300) || null,
      body,
      image_url: image || null,
      published_at: published!,
      league_id: optUuid(league),
      match_id: optUuid(match),
      author_name: str(fd.get("author_name")).slice(0, 60) || null,
      is_published: fd.get("is_published") === "on",
      is_pinned: fd.get("is_pinned") === "on",
    },
  };
}

// ---------------- البانرات ----------------

export interface BannerInput {
  slot: BannerSlot;
  title: string;
  image_url: string;
  link_url: string | null;
  priority: number;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
}

export function parseBannerForm(fd: FormLike): Result<BannerInput> {
  const errors: FieldErrors = {};
  const slot = str(fd.get("slot")) as BannerSlot;
  const title = str(fd.get("title")).slice(0, 80);
  const image = httpsUrl(str(fd.get("image_url")));
  const link = httpsUrl(str(fd.get("link_url")));
  const priority = Number(str(fd.get("priority")) || 100);
  const startsRaw = str(fd.get("starts_at"));
  const endsRaw = str(fd.get("ends_at"));
  const starts = startsRaw ? zonedInputToIso(startsRaw) : null;
  const ends = endsRaw ? zonedInputToIso(endsRaw) : null;

  if (!BANNER_SLOTS.includes(slot)) errors.slot = "اختر مكان الإعلان";
  if (title.length < 2) errors.title = "أدخل اسماً للإعلان";
  if (!image) errors.image_url = "رابط الصورة مطلوب ويبدأ بـ https://";
  if (link === false) errors.link_url = "الرابط يجب أن يبدأ بـ https://";
  if (!Number.isInteger(priority) || priority < 1 || priority > 999) errors.priority = "رقم بين 1 و 999";
  if (startsRaw && !starts) errors.starts_at = "تاريخ غير صحيح";
  if (endsRaw && !ends) errors.ends_at = "تاريخ غير صحيح";
  if (starts && ends && ends <= starts) errors.ends_at = "تاريخ الانتهاء يجب أن يكون بعد البداية";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      slot,
      title,
      image_url: image as string,
      link_url: link || null,
      priority,
      is_active: fd.get("is_active") === "on",
      starts_at: starts,
      ends_at: ends,
    },
  };
}

// ---------------- جدول الترتيب ----------------

export interface StandingInput {
  team_id: string;
  position: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goals_for: number;
  goals_against: number;
  points: number;
}

const STANDING_FIELDS = ["played", "won", "drawn", "lost", "goals_for", "goals_against", "points"] as const;

/**
 * الحقول: <field>_<teamId>. صف بدون «لعب» يُعتبر غير مشارك ويُحذف من الجدول.
 * المركز يُحسب: النقاط ثم فارق الأهداف ثم الأهداف المسجلة (أو يدوياً عبر position_<teamId>).
 */
export function parseStandingsForm(fd: FormLike, teamIds: string[]): Result<StandingInput[]> {
  const errors: FieldErrors = {};
  const rows: (StandingInput & { manualPos: number | null })[] = [];

  for (const teamId of teamIds) {
    if (!UUID.test(teamId)) continue;
    if (!str(fd.get(`played_${teamId}`))) continue;
    const values: Partial<Record<(typeof STANDING_FIELDS)[number], number>> = {};
    let bad = false;
    for (const f of STANDING_FIELDS) {
      const raw = str(fd.get(`${f}_${teamId}`)) || "0";
      const min = f === "points" ? -99 : 0;
      if (!/^-?\d+$/.test(raw) || Number(raw) < min || Number(raw) > 999) bad = true;
      values[f] = Number(raw);
    }
    const v = values as Record<(typeof STANDING_FIELDS)[number], number>;
    if (!bad && v.won + v.drawn + v.lost !== v.played) {
      errors[teamId] = "فاز + تعادل + خسر يجب أن يساوي لعب";
      continue;
    }
    if (bad) {
      errors[teamId] = "قيم غير صحيحة";
      continue;
    }
    const posRaw = str(fd.get(`position_${teamId}`));
    rows.push({ team_id: teamId, position: 0, ...v, manualPos: /^\d{1,2}$/.test(posRaw) ? Number(posRaw) : null });
  }

  if (Object.keys(errors).length) return { ok: false, errors };

  rows.sort(
    (a, b) =>
      (a.manualPos ?? 999) - (b.manualPos ?? 999) ||
      b.points - a.points ||
      b.goals_for - b.goals_against - (a.goals_for - a.goals_against) ||
      b.goals_for - a.goals_for,
  );
  return { ok: true, data: rows.map(({ manualPos: _m, ...r }, i) => ({ ...r, position: i + 1 })) };
}

// ---------------- سيرفرات البث ----------------

export const SERVER_QUALITIES = ["FHD", "HD", "SD"] as const;
export const SERVER_STATUSES = ["stable", "busy", "down"] as const;

export interface ServerInput {
  match_id: string;
  label: string;
  url: string;
  quality: (typeof SERVER_QUALITIES)[number];
  commentary: string | null;
  note: string | null;
  status: (typeof SERVER_STATUSES)[number];
  priority: number;
  premium_only: boolean;
}

/** رابط البث: https فقط (http مسموح لـ localhost للتطوير) */
export function streamUrl(value: string): string | false {
  try {
    const url = new URL(value);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return false;
    if (value.length > 2000) return false;
    return url.toString();
  } catch {
    return false;
  }
}

export function parseServerForm(fd: FormLike): Result<ServerInput> {
  const errors: FieldErrors = {};
  const match_id = str(fd.get("match_id"));
  const label = str(fd.get("label")).slice(0, 60);
  const rawUrl = str(fd.get("url"));
  const url = rawUrl ? streamUrl(rawUrl) : false;
  const quality = (str(fd.get("quality")) || "HD") as ServerInput["quality"];
  const status = (str(fd.get("status")) || "stable") as ServerInput["status"];
  const priority = Number(str(fd.get("priority")) || 1);

  if (!UUID.test(match_id)) errors.match_id = "مباراة غير صحيحة";
  if (label.length < 2) errors.label = "أدخل اسم السيرفر";
  if (!url) errors.url = "رابط البث يجب أن يبدأ بـ https://";
  if (!SERVER_QUALITIES.includes(quality)) errors.quality = "جودة غير صحيحة";
  if (!SERVER_STATUSES.includes(status)) errors.status = "حالة غير صحيحة";
  if (!Number.isInteger(priority) || priority < 1 || priority > 99) errors.priority = "رقم بين 1 و 99";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      match_id,
      label,
      url: url as string,
      quality,
      commentary: str(fd.get("commentary")).slice(0, 40) || null,
      note: str(fd.get("note")).slice(0, 80) || null,
      status,
      priority,
      premium_only: fd.get("premium_only") === "on",
    },
  };
}

// ---------------- روابط القنوات والشركاء ----------------


export const LINK_PLATFORM_LABEL: Record<LinkPlatform, string> = {
  telegram: "تليجرام",
  whatsapp: "واتساب",
  x: "X",
  instagram: "إنستغرام",
  youtube: "يوتيوب",
  tiktok: "تيك توك",
  facebook: "فيسبوك",
  snapchat: "سناب شات",
  website: "موقع",
  partner: "شريك",
};

export const LINK_PLACEMENT_LABEL: Record<LinkPlacement, string> = {
  partners: "قسم «قنواتنا وشركاؤنا» في الرئيسية",
  footer: "التذييل (Footer)",
  header: "الهيدر (أيقونة صغيرة)",
};

export interface LinkInput {
  platform: LinkPlatform;
  label: string;
  description: string | null;
  url: string;
  placement: LinkPlacement;
  sort: number;
  is_active: boolean;
}

export function parseLinkForm(fd: FormLike): Result<LinkInput> {
  const errors: FieldErrors = {};
  const platform = str(fd.get("platform")) as LinkPlatform;
  const placement = (str(fd.get("placement")) || "partners") as LinkPlacement;
  const label = str(fd.get("label")).slice(0, 60);
  const url = httpsUrl(str(fd.get("url")));
  const sort = Number(str(fd.get("sort")) || 100);

  if (!LINK_PLATFORMS.includes(platform)) errors.platform = "اختر المنصة";
  if (!LINK_PLACEMENTS.includes(placement)) errors.placement = "مكان غير صحيح";
  if (label.length < 2) errors.label = "أدخل اسماً يظهر للزوار";
  if (!url) errors.url = "الرابط مطلوب ويبدأ بـ https://";
  if (!Number.isInteger(sort) || sort < 1 || sort > 999) errors.sort = "رقم بين 1 و 999";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      platform,
      placement,
      label,
      description: str(fd.get("description")).slice(0, 120) || null,
      url: url as string,
      sort,
      is_active: fd.get("is_active") === "on",
    },
  };
}
