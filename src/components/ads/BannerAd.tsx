import Link from "next/link";
import { getAdPlacement, getBanner } from "@/lib/data/content";
import type { BannerSlot } from "@/types/database";
import { AdSenseUnit } from "./AdSenseUnit";

type AdSize = "leaderboard" | "rectangle";

/**
 * أحجام محجوزة مسبقاً (ارتفاع ثابت) — أي محتوى يُحمَّل لاحقاً (بانر/AdSense) لا يدفع العناصر: CLS = 0.
 * الجوال 100px (320×100)، والشاشات الأكبر 90px (728×90).
 */
const SIZES: Record<AdSize, string> = {
  leaderboard: "h-[100px] sm:h-[90px] w-full max-w-[970px]",
  rectangle: "h-[250px] w-full max-w-[300px]", // 300×250
};

const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

/** "home-inline-5" → { slot: "home-inline", index: 5 } */
function resolveSlot(slot: string): { slot: BannerSlot | null; index: number } {
  const inline = /^home-inline-(\d+)$/.exec(slot);
  if (inline) return { slot: "home-inline", index: Number(inline[1]) };
  const known: BannerSlot[] = ["home-top", "home-inline", "home-sidebar", "match-top", "match-sidebar", "news"];
  return { slot: known.includes(slot as BannerSlot) ? (slot as BannerSlot) : null, index: 0 };
}

/**
 * مساحة إعلانية للنسخة المجانية.
 * - تُخفى تلقائياً للمشتركين (hidden = isPremium).
 * - تعرض البانر الفعّال لهذا المكان من لوحة التحكم (جدول banners)،
 *   وإلا مساحة افتراضية تدعو للاشتراك.
 */
export async function BannerAd({
  slot,
  size = "leaderboard",
  hidden = false,
}: {
  slot: string;
  size?: AdSize;
  hidden?: boolean;
}) {
  if (hidden) return null;

  const resolved = resolveSlot(slot);
  const placement = resolved.slot ? await getAdPlacement(resolved.slot) : null;

  // وضع المكان من لوحة التحكم (الإعلانات ← أماكن الإعلانات)
  if (placement?.mode === "off") return null;
  if (placement?.mode === "adsense" && ADSENSE_CLIENT && placement.adsense_slot) {
    return (
      <aside aria-label="إعلان" data-ad-slot={slot} className={`${SIZES[size]} relative mx-auto overflow-hidden rounded-card bg-surface/40`}>
        <AdSenseUnit client={ADSENSE_CLIENT} slot={placement.adsense_slot} />
      </aside>
    );
  }

  const banner = resolved.slot ? await getBanner(resolved.slot, resolved.index) : null;

  if (banner) {
    const img = (
      // eslint-disable-next-line @next/next/no-img-element -- صور المعلنين من نطاقات متعددة
      <img src={banner.image_url} alt={banner.title} loading="lazy" className="size-full object-cover" />
    );
    return (
      <aside aria-label="إعلان" data-ad-slot={slot} className={`${SIZES[size]} relative mx-auto overflow-hidden rounded-card border border-border bg-surface`}>
        <span className="absolute top-2 start-2 z-10 rounded-badge bg-bg/80 px-1.5 py-0.5 text-[10px] font-semibold text-muted">إعلان</span>
        {banner.link_url ? (
          <a href={banner.link_url} target="_blank" rel="sponsored noopener noreferrer" className="block size-full">
            {img}
          </a>
        ) : (
          img
        )}
      </aside>
    );
  }

  return (
    <aside
      aria-label="إعلان"
      data-ad-slot={slot}
      className={`${SIZES[size]} relative mx-auto flex flex-col items-center justify-center gap-1 overflow-hidden rounded-card border border-dashed border-border bg-surface/60 text-center`}
    >
      <span className="absolute top-2 start-2 text-[10px] font-semibold text-muted/70">إعلان</span>
      <p className="text-sm text-muted">الإعلان الوحيد الذي ستراه: هدفٌ في الشباك.</p>
      <Link href="/subscribe" className="text-xs font-bold text-gold hover:underline">
        ترقَّ إلى plus
      </Link>
    </aside>
  );
}
