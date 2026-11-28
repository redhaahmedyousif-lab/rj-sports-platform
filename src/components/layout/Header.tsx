import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { SocialIcon } from "@/components/home/PartnersSection";
import { getSiteLinks } from "@/lib/data/links";
import { getCurrentUser, isPremiumUser } from "@/lib/data/user";
import { SITE_NAME } from "@/lib/brand";
import { isSupabaseConfigured } from "@/lib/supabase/config";

// العناصر ذات soon: true تُفعَّل في المراحل القادمة
const NAV: { href: string; label: string; soon?: boolean }[] = [
  { href: "/", label: "المباريات" },
  { href: "/leagues", label: "البطولات" },
  { href: "/news", label: "الأخبار" },
];

export async function Header() {
  const [user, isPremium, headerLinks] = await Promise.all([getCurrentUser(), isPremiumUser(), getSiteLinks("header")]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
        <Link href="/" aria-label={`${SITE_NAME} — الرئيسية`} className="shrink-0">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-1 sm:flex">
          {NAV.map((item) =>
            item.soon ? (
              <span key={item.href} title="قريباً" className="cursor-default px-3 py-1.5 text-sm text-muted/50">
                {item.label}
              </span>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-btn px-3 py-1.5 text-sm font-semibold text-body transition hover:bg-surface hover:text-fg"
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>

        <div className="ms-auto flex items-center gap-2">
          {/* روابط الهيدر (من لوحة التحكم) — أيقونات صغيرة على الشاشات الكبيرة فقط */}
          {headerLinks.slice(0, 3).map((l) => (
            <a
              key={l.id}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              title={l.label}
              aria-label={`${l.label} (يفتح في نافذة جديدة)`}
              className="hidden size-8 place-items-center rounded-full text-body ring-1 ring-border transition hover:text-fg md:grid"
            >
              <SocialIcon icon={l.platform} size={15} />
            </a>
          ))}
          {isPremium ? (
            <span className="rounded-full bg-gold px-3 py-1.5 font-display text-xs font-extrabold text-gold-fg" title="أنت مشترك في plus">
              plus
            </span>
          ) : (
            <Link
              href="/subscribe"
              className="rounded-full bg-gold px-3.5 py-1.5 font-display text-xs font-extrabold text-gold-fg transition hover:bg-gold-deep"
            >
              ترقَّ إلى plus
            </Link>
          )}

          {isSupabaseConfigured &&
            (user ? (
              <Link
                href="/account"
                aria-label="حسابي"
                title={user.email ?? "حسابي"}
                className="grid size-9 place-items-center rounded-full bg-surface-2 text-sm font-bold uppercase ring-1 ring-border transition hover:bg-border"
              >
                {(user.email ?? "?").slice(0, 1)}
              </Link>
            ) : (
              <Link href="/login" className="rounded-full bg-surface-2 px-3 py-1.5 text-sm font-semibold transition hover:bg-border">
                دخول
              </Link>
            ))}
        </div>
      </div>

      {/* الجوال: الأقسام في سطر ثانٍ (القائمة الأفقية أعلاه مخفية تحت sm) */}
      <nav aria-label="الأقسام" className="flex justify-center gap-1 border-t border-border/60 px-4 py-1 sm:hidden">
        {NAV.filter((item) => !item.soon).map((item) => (
          <Link key={item.href} href={item.href} className="rounded-badge px-4 py-1.5 text-sm text-muted transition hover:bg-surface hover:text-fg">
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
