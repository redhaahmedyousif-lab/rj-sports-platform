import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { CheckLine } from "@/components/ui/line-icons";

/**
 * بطاقة الترقية «plus بدون إعلانات» (دليل الهوية — 07).
 * الذهبي حصراً للاشتراك، ونص الزر داكن دائماً فوق الذهبي.
 * dismissible: زر «لاحقاً» يُخفي البطاقة (يُدار في UpgradeMoment داخل صفحة المباراة).
 */
export const PLUS_PERKS = ["بلا فواصل إعلانية قبل البث أو أثناءه", "أولوية على سيرفرات FHD", "جودة عالية حتى 1080p"];

export function PremiumPromo({ onLater, compact = false }: { onLater?: () => void; compact?: boolean }) {
  return (
    <section className="relative overflow-hidden rounded-card border border-gold/40 bg-surface p-5">
      <div className="mb-4 flex items-center justify-between text-xs">
        <span className="flex items-center gap-2">
          <LogoMark size={22} />
          <span className="rounded-badge bg-gold px-1.5 py-0.5 font-display text-[11px] font-extrabold text-gold-fg">plus</span>
        </span>
        <span className="font-semibold text-gold">بدون إعلانات</span>
      </div>
      <h3 className={`${compact ? "text-lg" : "text-xl"} leading-snug font-extrabold`}>
        المباراة لا تتوقف.. فلماذا تتوقف أنت للإعلانات؟
      </h3>
      <p className="mt-2 text-sm text-body">تسعون دقيقةً صافية، كما أرادها الحكم.</p>
      {!compact && (
        <ul className="mt-4 space-y-2 text-sm text-body">
          {PLUS_PERKS.map((perk) => (
            <li key={perk} className="flex items-center gap-2">
              <CheckLine size={16} className="shrink-0 text-gold" />
              {perk}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-sm text-muted">
        <span className="num text-2xl font-extrabold text-fg">1.99$</span> / شهرياً · إلغاء في أي وقت
      </p>
      <div className={`mt-4 grid gap-2 ${onLater ? "grid-cols-[1fr_auto]" : ""}`}>
        <Link
          href="/subscribe"
          className="rounded-btn bg-gold py-2.5 text-center font-display font-extrabold text-gold-fg transition hover:bg-gold-deep"
        >
          ترقَّ إلى plus
        </Link>
        {onLater && (
          <button type="button" onClick={onLater} className="rounded-btn px-5 py-2.5 font-semibold text-body ring-1 ring-border hover:bg-surface-2">
            لاحقاً
          </button>
        )}
      </div>
    </section>
  );
}
