import "server-only";
import { cache } from "react";
import { activePartners } from "@/config/partners";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { LinkPlacement, LinkPlatform, SiteLink } from "@/types/database";

/**
 * روابط القنوات والشركاء — من قاعدة البيانات (تُدار من لوحة التحكم ← الروابط).
 * قيم افتراضية آمنة: إذا لم تُضف روابط بعد (أو الجدول غير موجود) تُستخدم روابط
 * متغيرات البيئة NEXT_PUBLIC_SOCIAL_* كما كان سابقاً — فلا يختفي القسم فجأة.
 */
const getAllLinks = cache(async (): Promise<SiteLink[] | null> => {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("site_links").select("*").eq("is_active", true).order("sort").order("label");
  if (error) {
    // 0010 لم تُطبَّق بعد — نعود للقيم الافتراضية
    console.error("[site_links]", error.message);
    return null;
  }
  return (data ?? []) as SiteLink[];
});

/** روابط مكان معيّن. null من القاعدة = استخدم الافتراضي */
export async function getSiteLinks(placement: LinkPlacement): Promise<SiteLink[]> {
  const all = await getAllLinks();
  if (all && all.length > 0) return all.filter((l) => l.placement === placement);

  // افتراضي: قنوات البيئة في قسم الشركاء والتذييل
  if (placement === "header") return [];
  return activePartners().map((p, i) => ({
    id: `env-${p.id}`,
    platform: p.icon as LinkPlatform,
    label: p.name,
    description: p.description,
    url: p.href,
    placement,
    sort: i + 1,
    is_active: true,
  }));
}
