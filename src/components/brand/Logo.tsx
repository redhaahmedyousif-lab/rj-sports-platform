/**
 * شعار GoalMood plus (دليل الهوية — 01):
 * حرف G حلقةُ ملعبٍ مفتوحة (فتحتها مرمى)، مثلث التشغيل في قلبها هو البث ويشكّل ذراع G،
 * وعلامة + الذهبية كرةٌ تعبر خط المرمى.
 * - تحت 32px تُستخدم النسخة المبسّطة: بلا + وبحلقة أسمك (simple).
 * - mono="white" فوق البث والفيديو.
 * ممنوع: المط، التدوير، تغيير الألوان، التوهج والظلال، فصل علامة +.
 */
export function LogoMark({
  size = 32,
  simple = size < 32,
  mono,
  title,
}: {
  size?: number;
  simple?: boolean;
  mono?: "white" | "black";
  title?: string;
}) {
  const ring = mono === "black" ? "#0b0f14" : mono === "white" ? "#ffffff" : "#f2f5f8";
  const play = mono === "black" ? "#0b0f14" : mono === "white" ? "#ffffff" : "#22e39a";
  const plus = mono === "black" ? "#0b0f14" : mono === "white" ? "#ffffff" : "#f5c451";
  const stroke = simple ? 7 : 5;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className="shrink-0"
    >
      {/* الحلقة المفتوحة: الفتحة في الجهة اليمنى العليا = المرمى */}
      <path d="M39.97 29.81A17 17 0 1 1 37.02 13.07" stroke={ring} strokeWidth={stroke} strokeLinecap="round" />
      {/* ذراع G */}
      {!simple && <path d="M39.97 29.81H31" stroke={ring} strokeWidth={stroke} strokeLinecap="round" />}
      {/* مثلث التشغيل */}
      <path d="M19.5 16.2 31.2 24l-11.7 7.8z" fill={play} stroke={play} strokeWidth={1.6} strokeLinejoin="round" />
      {/* علامة + */}
      {!simple && <path d="M41.5 3.8v9.4M36.8 8.5h9.4" stroke={plus} strokeWidth={3.4} strokeLinecap="round" />}
    </svg>
  );
}

/** الشعار الكامل: العلامة + GoalMood + شارة plus الذهبية */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2" dir="ltr">
      <LogoMark size={size} />
      <span className="font-display text-lg leading-none font-extrabold tracking-tight text-fg">GoalMood</span>
      <span className="rounded-badge bg-gold px-1.5 py-0.5 font-display text-[11px] leading-none font-extrabold text-gold-fg">plus</span>
    </span>
  );
}
