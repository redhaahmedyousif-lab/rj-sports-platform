import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { SocialIcon } from "@/components/home/PartnersSection";
import { getSiteLinks } from "@/lib/data/links";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/brand";

/** التذييل: الشعار + أقسام المنصة + روابط القنوات (تُدار من لوحة التحكم ← القنوات والشركاء) */
export async function Footer() {
  const links = await getSiteLinks("footer");

  return (
    <footer className="mt-12 border-t border-border py-8 text-sm text-muted">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <LogoMark size={26} />
          <div>
            <p className="font-display font-bold text-fg">{SITE_TAGLINE}</p>
            <p className="text-xs">
              © <span className="num">{new Date().getFullYear()}</span> {SITE_NAME}. جميع الحقوق محفوظة.
            </p>
          </div>
        </div>

        <nav aria-label="روابط التذييل" className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/leagues" className="hover:text-fg">
            البطولات
          </Link>
          <Link href="/news" className="hover:text-fg">
            الأخبار
          </Link>
          <Link href="/subscribe" className="hover:text-fg">
            ترقَّ إلى plus
          </Link>
        </nav>

        {links.length > 0 && (
          <ul aria-label="قنواتنا" className="flex flex-wrap gap-2">
            {links.map((l) => (
              <li key={l.id}>
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={l.label}
                  aria-label={`${l.label} (يفتح في نافذة جديدة)`}
                  className="grid size-9 place-items-center rounded-full text-body ring-1 ring-border transition hover:text-fg hover:ring-info/50"
                >
                  <SocialIcon icon={l.platform} size={17} />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </footer>
  );
}
