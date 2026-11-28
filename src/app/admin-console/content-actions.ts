"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import {
  parseBannerForm,
  parseLeagueForm,
  parseLinkForm,
  parseNewsForm,
  parseServerForm,
  SERVER_STATUSES,
  parseStandingsForm,
  parseTeamForm,
  planTeamRefs,
} from "@/lib/admin/content-validation";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "./actions";

/**
 * إجراءات إدارة المحتوى. نفس نموذج الحماية في actions.ts:
 * requireAdmin() (404 لغير المشرف) ثم جلسة المستخدم نفسه — سياسات RLS هي الطبقة الأخيرة.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type DbError = { message: string; code?: string };

function dbError(e: DbError, fallback = "تعذّر الحفظ في قاعدة البيانات. حاول مرة أخرى."): ActionState {
  console.error("[content action]", e.code, e.message);
  if (e.code === "23505") return { ok: false, message: "القيمة مستخدمة مسبقاً (الرابط/المعرّف يجب أن يكون فريداً)." };
  if (e.code === "23503") return { ok: false, message: "لا يمكن الحذف: العنصر مرتبط ببيانات أخرى." };
  return { ok: false, message: fallback };
}

const idFrom = (fd: FormData) => {
  const id = String(fd.get("id") ?? "");
  return UUID.test(id) ? id : null;
};

// ---------------- البطولات ----------------

export async function saveLeague(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = parseLeagueForm(fd);
  if (!parsed.ok) return { ok: false, errors: parsed.errors, message: "راجع الحقول المظللة." };
  const supabase = await createClient();
  const id = idFrom(fd);
  const { error } = id
    ? await supabase.from("leagues").update(parsed.data).eq("id", id)
    : await supabase.from("leagues").insert(parsed.data);
  if (error) return dbError(error);
  refresh();
  return { ok: true, message: id ? "تم حفظ البطولة ✓" : `تمت إضافة «${parsed.data.name}» ✓` };
}

/** حذف البطولة: يحذف مبارياتها وترتيبها (cascade)، ويفصل الفرق والأخبار عنها */
export async function deleteLeague(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = idFrom(fd);
  if (!id) return { ok: false, message: "طلب غير صحيح" };
  const supabase = await createClient();
  const { error } = await supabase.from("leagues").delete().eq("id", id);
  if (error) return dbError(error, "تعذّر حذف البطولة.");
  refresh();
  return { ok: true, message: "تم حذف البطولة." };
}

// ---------------- الفرق ----------------

export async function saveTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = parseTeamForm(fd);
  if (!parsed.ok) return { ok: false, errors: parsed.errors, message: "راجع الحقول المظللة." };
  const supabase = await createClient();
  const id = idFrom(fd);
  const { refs, ...fields } = parsed.data;

  // معرّفات المزوّدين: أساسي في teams.external_ref والبقية في team_refs (منع تكرار الفريق بين المزوّدين)
  let plan: { primary: string | null; extras: string[] } | null = null;
  if (refs) {
    let current: string | null = null;
    if (id) {
      const { data } = await supabase.from("teams").select("external_ref").eq("id", id).maybeSingle();
      current = (data?.external_ref as string | null) ?? null;
    }
    plan = planTeamRefs(current, refs);
  }
  const row = plan ? { ...fields, external_ref: plan.primary } : fields;

  let teamId = id;
  if (id) {
    const { error } = await supabase.from("teams").update(row).eq("id", id);
    if (error) return dbError(error);
  } else {
    const { data, error } = await supabase.from("teams").insert(row).select("id").single();
    if (error) return dbError(error);
    teamId = data.id as string;
  }

  let note = "";
  if (plan && teamId) {
    const { data: existing, error: readError } = await supabase.from("team_refs").select("ref").eq("team_id", teamId);
    if (readError) {
      // قبل migration 0011: المعرّف الإضافي لا يُحفظ (الأساسي محفوظ)
      if (plan.extras.length) note = " — المعرّف الثاني يحتاج تطبيق migration 0011";
    } else {
      const stale = (existing ?? []).map((r) => r.ref as string).filter((r) => !plan.extras.includes(r));
      if (stale.length) await supabase.from("team_refs").delete().eq("team_id", teamId).in("ref", stale);
      if (plan.extras.length) {
        const { error } = await supabase.from("team_refs").upsert(
          plan.extras.map((ref) => ({ ref, team_id: teamId })),
          { onConflict: "ref", ignoreDuplicates: true },
        );
        if (error) return dbError(error);
      }
    }
  }
  refresh();
  return { ok: true, message: (id ? "تم حفظ الفريق ✓" : `تمت إضافة «${parsed.data.name}» ✓`) + note };
}

/** حذف الفريق مسموح فقط إذا لم يكن له مباريات (المباريات لا تُحذف ضمنياً) */
export async function deleteTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = idFrom(fd);
  if (!id) return { ok: false, message: "طلب غير صحيح" };
  const supabase = await createClient();
  const { count } = await supabase
    .from("matches")
    .select("id", { count: "exact", head: true })
    .or(`home_team_id.eq.${id},away_team_id.eq.${id}`);
  if (count) return { ok: false, message: `لا يمكن حذف الفريق: مرتبط بـ ${count} مباراة. احذف مبارياته أو انقلها أولاً.` };
  const { error } = await supabase.from("teams").delete().eq("id", id);
  if (error) return dbError(error, "تعذّر حذف الفريق.");
  refresh();
  return { ok: true, message: "تم حذف الفريق." };
}

// ---------------- المباريات (حذف سريع من القائمة) ----------------

export async function deleteMatchQuick(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = idFrom(fd);
  if (!id) return { ok: false, message: "طلب غير صحيح" };
  const supabase = await createClient();
  const { error } = await supabase.from("matches").delete().eq("id", id);
  if (error) return dbError(error, "تعذّر حذف المباراة.");
  refresh();
  return { ok: true, message: "تم حذف المباراة." };
}

// ---------------- الأخبار ----------------

export async function saveNews(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { basePath } = await requireAdmin();
  const parsed = parseNewsForm(fd);
  if (!parsed.ok) return { ok: false, errors: parsed.errors, message: "راجع الحقول المظللة." };
  const supabase = await createClient();
  const id = idFrom(fd);

  if (id) {
    const { error } = await supabase.from("news").update(parsed.data).eq("id", id);
    if (error) return dbError(error);
    refresh();
    return { ok: true, message: "تم حفظ الخبر ✓" };
  }

  const { data, error } = await supabase.from("news").insert(parsed.data).select("id").single();
  if (error) return dbError(error);
  redirect(`${basePath}/news/${data.id}?created=1`);
}

export async function deleteNews(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { basePath } = await requireAdmin();
  const id = idFrom(fd);
  if (!id) return { ok: false, message: "طلب غير صحيح" };
  const supabase = await createClient();
  const { error } = await supabase.from("news").delete().eq("id", id);
  if (error) return dbError(error, "تعذّر حذف الخبر.");
  if (fd.get("redirect")) redirect(`${basePath}/news?deleted=1`);
  refresh();
  return { ok: true, message: "تم حذف الخبر." };
}

// ---------------- البانرات ----------------

export async function saveBanner(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = parseBannerForm(fd);
  if (!parsed.ok) return { ok: false, errors: parsed.errors, message: "راجع الحقول المظللة." };
  const supabase = await createClient();
  const id = idFrom(fd);
  const { error } = id
    ? await supabase.from("banners").update(parsed.data).eq("id", id)
    : await supabase.from("banners").insert(parsed.data);
  if (error) return dbError(error);
  refresh();
  return { ok: true, message: id ? "تم حفظ الإعلان ✓" : "تمت إضافة الإعلان ✓" };
}

export async function deleteBanner(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = idFrom(fd);
  if (!id) return { ok: false, message: "طلب غير صحيح" };
  const supabase = await createClient();
  const { error } = await supabase.from("banners").delete().eq("id", id);
  if (error) return dbError(error, "تعذّر حذف الإعلان.");
  refresh();
  return { ok: true, message: "تم حذف الإعلان." };
}

// ---------------- جدول الترتيب ----------------

/** حفظ الجدول اليدوي لبطولة: يستبدل صفوفها بالكامل (الصفوف الفارغة = خارج الجدول) */
export async function saveStandings(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const leagueId = String(fd.get("league_id") ?? "");
  if (!UUID.test(leagueId)) return { ok: false, message: "بطولة غير صحيحة" };
  const teamIds = String(fd.get("team_ids") ?? "").split(",").filter((t) => UUID.test(t)).slice(0, 60);
  const parsed = parseStandingsForm(fd, teamIds);
  if (!parsed.ok) return { ok: false, errors: parsed.errors, message: "راجع الصفوف المظللة." };

  const supabase = await createClient();
  const rows = parsed.data.map((r) => ({ ...r, league_id: leagueId }));
  const keep = rows.map((r) => r.team_id);

  if (rows.length) {
    const { error } = await supabase.from("standings").upsert(rows, { onConflict: "league_id,team_id" });
    if (error) return dbError(error);
  }
  let del = supabase.from("standings").delete().eq("league_id", leagueId);
  if (keep.length) del = del.not("team_id", "in", `(${keep.join(",")})`);
  const { error: delError } = await del;
  if (delError) return dbError(delError);

  refresh();
  return { ok: true, message: rows.length ? `تم حفظ الترتيب (${rows.length} فريقاً) ✓` : "تم مسح الجدول اليدوي — سيُعرض الترتيب المحسوب من النتائج." };
}

// ---------------- سيرفرات البث ----------------

export async function saveServer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = parseServerForm(fd);
  if (!parsed.ok) return { ok: false, errors: parsed.errors, message: "راجع الحقول المظللة." };
  const supabase = await createClient();
  const id = idFrom(fd);
  const { error } = id
    ? await supabase.from("stream_servers").update(parsed.data).eq("id", id)
    : await supabase.from("stream_servers").insert(parsed.data);
  if (error) return dbError(error);
  refresh();
  return { ok: true, message: id ? "تم حفظ السيرفر ✓" : "تمت إضافة السيرفر ✓" };
}

export async function deleteServer(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = idFrom(fd);
  if (!id) return { ok: false, message: "طلب غير صحيح" };
  const supabase = await createClient();
  const { error } = await supabase.from("stream_servers").delete().eq("id", id);
  if (error) return dbError(error, "تعذّر حذف السيرفر.");
  refresh();
  return { ok: true, message: "تم حذف السيرفر." };
}

/** تغيير حالة السيرفر بنقرة (مستقر/مزدحم/متوقف) — يصل للمشاهدين لحظياً ويُفعّل التبديل التلقائي */
export async function setServerStatus(serverId: string, status: string): Promise<ActionState> {
  await requireAdmin();
  if (!UUID.test(serverId) || !(SERVER_STATUSES as readonly string[]).includes(status)) return { ok: false, message: "طلب غير صحيح" };
  const supabase = await createClient();
  const { error } = await supabase.from("stream_servers").update({ status }).eq("id", serverId);
  if (error) return dbError(error);
  refresh();
  return { ok: true };
}

/** ترتيب السيرفرات: priority = موضعها في القائمة (1 = الرئيسي) */
export async function reorderServers(matchId: string, orderedIds: string[]): Promise<ActionState> {
  await requireAdmin();
  if (!UUID.test(matchId) || orderedIds.some((id) => !UUID.test(id)) || orderedIds.length > 20) return { ok: false, message: "طلب غير صحيح" };
  const supabase = await createClient();
  const results = await Promise.all(
    orderedIds.map((id, i) => supabase.from("stream_servers").update({ priority: i + 1 }).eq("id", id).eq("match_id", matchId)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return dbError(failed.error);
  refresh();
  return { ok: true };
}

// ---------------- تنبيه الهدف (غرفة المباشر) ----------------

/**
 * هدف سريع: يُسجَّل كحدث عبر add_match_event (يحدّث النتيجة في نفس المعاملة)،
 * فيصل للمشاهدين لحظياً كتنبيه داخل المشغّل + تحديث النتيجة والخط الزمني.
 */
export async function sendGoal(input: {
  matchId: string;
  team: "home" | "away";
  type: string;
  minute: number;
  extraMinute?: number | null;
  player?: string;
}): Promise<ActionState> {
  await requireAdmin();
  const { matchId, team, type, minute } = input;
  const extra = input.extraMinute ?? null;
  if (!UUID.test(matchId)) return { ok: false, message: "مباراة غير صحيحة" };
  if (team !== "home" && team !== "away") return { ok: false, message: "اختر الفريق المسجّل" };
  if (!["goal", "penalty_goal", "own_goal"].includes(type)) return { ok: false, message: "نوع الهدف غير صحيح" };
  if (!Number.isInteger(minute) || minute < 0 || minute > 130) return { ok: false, message: "الدقيقة بين 0 و 130" };
  if (extra !== null && (!Number.isInteger(extra) || extra < 1 || extra > 30)) return { ok: false, message: "بدل الضائع بين 1 و 30" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_match_event", {
    p_match_id: matchId,
    p_type: type,
    p_team: team,
    p_minute: minute,
    p_extra_minute: extra,
    p_player: (input.player ?? "").trim().slice(0, 80) || null,
    p_secondary_player: null,
    p_detail: null,
  });
  if (error) return dbError(error, "تعذّر إرسال الهدف.");
  refresh();
  return { ok: true, message: "انطلق التنبيه ✓" };
}

// ---------------- المشرفون ----------------

const ROLE_ERRORS: Record<string, string> = {
  user_not_found: "لا يوجد حساب بهذا الإيميل. اطلب منه التسجيل في الموقع أولاً.",
  owner_only: "إدارة المشرفين لمالك المنصة فقط.",
  cannot_demote_owner: "لا يمكن سحب صلاحية مالك المنصة.",
};

function roleError(e: DbError): ActionState {
  const key = Object.keys(ROLE_ERRORS).find((k) => e.message.includes(k));
  if (key) return { ok: false, message: ROLE_ERRORS[key] };
  return dbError(e, "تعذّر تغيير الصلاحية.");
}

/** ترقية حساب مسجّل إلى مشرف بالإيميل */
export async function promoteAdmin(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, errors: { email: "أدخل إيميلاً صحيحاً" } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_role", { p_email: email, p_role: "admin" });
  if (error) return roleError(error);
  refresh();
  return { ok: true, message: `أصبح ${email} مشرفاً ✓ — يفتح اللوحة من نفس الرابط السري بعد تسجيل الدخول.` };
}

/** سحب صلاحية المشرف (يبقى حسابه واشتراكه كما هما) */
export async function revokeAdmin(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!email) return { ok: false, message: "طلب غير صحيح" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_role", { p_email: email, p_role: "user" });
  if (error) return roleError(error);
  refresh();
  return { ok: true, message: "تم سحب الصلاحية." };
}

// ---------------- روابط القنوات والشركاء ----------------

export async function saveLink(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = parseLinkForm(fd);
  if (!parsed.ok) return { ok: false, errors: parsed.errors, message: "راجع الحقول المظللة." };
  const supabase = await createClient();
  const id = idFrom(fd);
  const { error } = id
    ? await supabase.from("site_links").update(parsed.data).eq("id", id)
    : await supabase.from("site_links").insert(parsed.data);
  if (error) return dbError(error);
  refresh();
  return { ok: true, message: id ? "تم حفظ الرابط ✓" : `تمت إضافة «${parsed.data.label}» ✓` };
}

export async function deleteLink(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = idFrom(fd);
  if (!id) return { ok: false, message: "طلب غير صحيح" };
  const supabase = await createClient();
  const { error } = await supabase.from("site_links").delete().eq("id", id);
  if (error) return dbError(error, "تعذّر حذف الرابط.");
  refresh();
  return { ok: true, message: "تم حذف الرابط." };
}

// ---------------- أماكن الإعلانات ----------------

export async function saveAdPlacement(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const slot = String(fd.get("slot") ?? "");
  const mode = String(fd.get("mode") ?? "house");
  const adsenseSlot = String(fd.get("adsense_slot") ?? "").trim();
  if (!["home-top", "home-inline", "home-sidebar", "match-top", "match-sidebar", "news", "player"].includes(slot)) {
    return { ok: false, message: "مكان غير صحيح" };
  }
  if (!["house", "adsense", "off"].includes(mode)) return { ok: false, message: "وضع غير صحيح" };
  if (mode === "adsense" && !/^[0-9]{6,20}$/.test(adsenseSlot)) {
    return { ok: false, errors: { adsense_slot: "رقم الوحدة (data-ad-slot) أرقام فقط" }, message: "أدخل رقم وحدة AdSense." };
  }
  if (slot === "player" && mode === "adsense") return { ok: false, message: "داخل المشغّل: شارة راعٍ نصية فقط (قاعدة 4%)." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("ad_placements")
    .upsert({ slot, mode, adsense_slot: adsenseSlot || null }, { onConflict: "slot" });
  if (error) return dbError(error);
  refresh();
  return { ok: true, message: "تم الحفظ ✓" };
}

// ---------------- المزامنة التلقائية ----------------

/** إعداد مزامنة بطولة: المزوّد + معرّف البطولة لديه + التفعيل + إنشاء الفرق + الترتيب */
export async function saveLeagueSync(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = idFrom(fd);
  if (!id) return { ok: false, message: "بطولة غير صحيحة" };
  const { getProvider } = await import("@/lib/sync/providers");
  const providerId = String(fd.get("sync_provider") ?? "api-football");
  const provider = getProvider(providerId);
  if (!provider) return { ok: false, errors: { sync_provider: "اختر مزوّداً" } };
  const externalId = String(fd.get("sync_external_id") ?? "").trim().toLowerCase();
  if (externalId && !provider.validateLeagueId(externalId)) {
    return {
      ok: false,
      errors: { sync_external_id: provider.id === "api-ninjas" ? "اختر بطولة من قائمة API Ninjas" : "رقم البطولة لدى API-Football (أرقام فقط)" },
    };
  }
  const enabled = fd.get("sync_enabled") === "on";
  if (enabled && !externalId) return { ok: false, errors: { sync_external_id: "أدخل معرّف البطولة قبل التفعيل" } };
  const supabase = await createClient();
  const base = {
    sync_provider: externalId ? provider.id : null,
    sync_external_id: externalId || null,
    sync_enabled: enabled,
    sync_create_teams: fd.get("sync_create_teams") === "on",
  };
  let { error } = await supabase
    .from("leagues")
    .update({ ...base, sync_standings: fd.get("sync_standings") === "on" })
    .eq("id", id);
  // قبل migration 0011: لا عمود sync_standings — نحفظ بقية الإعدادات
  if (error && (error.code === "42703" || error.code === "PGRST204")) ({ error } = await supabase.from("leagues").update(base).eq("id", id));
  if (error?.code === "23514") return { ok: false, message: "مزوّد API Ninjas يحتاج تطبيق migration 0011 أولاً." };
  if (error) return dbError(error);
  refresh();
  return { ok: true, message: enabled ? `المزامنة مفعّلة عبر ${provider.label} ✓` : "تم الحفظ (المزامنة معطّلة)" };
}

/** مزامنة يدوية الآن (كل البطولات المفعّلة أو بطولة واحدة) */
export async function runSyncNow(leagueId?: string): Promise<ActionState> {
  await requireAdmin();
  if (leagueId && !UUID.test(leagueId)) return { ok: false, message: "بطولة غير صحيحة" };
  try {
    const { runSync } = await import("@/lib/sync/engine");
    const s = await runSync({ trigger: "manual", leagueId });
    refresh();
    if (s.status === "skipped") return { ok: false, message: s.message ?? "لم تُنفَّذ المزامنة." };
    const t = s.leagues.reduce(
      (a, l) => ({ ins: a.ins + l.inserted, upd: a.upd + l.updated, lock: a.lock + l.skippedLocked, st: a.st + (l.standings ?? 0) }),
      { ins: 0, upd: 0, lock: 0, st: 0 },
    );
    const failed = s.leagues.filter((l) => l.error).length;
    return {
      ok: s.status !== "error",
      message: `اكتملت: ${t.ins} جديدة · ${t.upd} محدّثة · ${t.lock} مقفلة يدوياً لم تُلمس${t.st ? ` · ${t.st} صف ترتيب` : ""}${failed ? ` · ${failed} بطولة فشلت` : ""}`,
    };
  } catch (e) {
    console.error("[runSyncNow]", (e as Error).message);
    return { ok: false, message: "تعذّرت المزامنة. تحقق من المفاتيح ثم أعد المحاولة." };
  }
}

/** قفل/فتح مباراة أمام المزامنة (القفل يوضع تلقائياً مع أي تعديل يدوي) */
export async function setMatchLock(matchId: string, locked: boolean): Promise<ActionState> {
  await requireAdmin();
  if (!UUID.test(matchId)) return { ok: false, message: "طلب غير صحيح" };
  const supabase = await createClient();
  const { error } = await supabase.from("matches").update({ manual_lock: locked }).eq("id", matchId);
  if (error) return dbError(error);
  refresh();
  return { ok: true, message: locked ? "المباراة مقفلة أمام المزامنة" : "المزامنة مسموحة لهذه المباراة" };
}
