"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import {
  CalendarLine,
  CheckLine,
  HdLine,
  PlayLine,
  RefreshLine,
  ScreenLine,
  ServerLine,
  ShareLine,
  TrophyLine,
  UsersLine,
} from "@/components/ui/line-icons";

type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

/** أقسام اللوحة مجمّعة: المباشر أولاً ثم المحتوى ثم الإيراد — أيقونات خطّية بلا رموز تعبيرية */
const GROUPS: { title: string; items: { href: string; label: string; icon: Icon; live?: boolean; gold?: boolean }[] }[] = [
  {
    title: "المباريات",
    items: [
      { href: "", label: "نظرة عامة", icon: HdLine },
      { href: "/live", label: "غرفة المباشر", icon: PlayLine, live: true },
      { href: "/matches", label: "المباريات", icon: CalendarLine },
      { href: "/matches/new", label: "مباراة جديدة", icon: ScreenLine },
      { href: "/sync", label: "المزامنة التلقائية", icon: RefreshLine },
    ],
  },
  {
    title: "المحتوى",
    items: [
      { href: "/leagues", label: "البطولات", icon: TrophyLine, gold: true },
      { href: "/teams", label: "الفرق", icon: UsersLine },
      { href: "/standings", label: "جداول الترتيب", icon: ServerLine },
      { href: "/news", label: "الأخبار", icon: ShareLine },
      { href: "/links", label: "القنوات والشركاء", icon: ShareLine },
      { href: "/reviews", label: "التقييمات", icon: CheckLine },
    ],
  },
  {
    title: "الإيراد",
    items: [
      { href: "/subscriptions", label: "اشتراكات plus", icon: UsersLine, gold: true },
      { href: "/banners", label: "الرعاة والإعلانات", icon: ScreenLine },
    ],
  },
  {
    title: "الإدارة",
    items: [{ href: "/admins", label: "المشرفون", icon: UsersLine }],
  },
];

/** القسم الحالي بغض النظر عن البادئة (المسار السري أو الداخلي بعد rewrite) */
function sectionOf(pathname: string) {
  return pathname.replace(/^\/[^/]+/, "");
}

export function AdminNav({ basePath }: { basePath: string }) {
  const section = sectionOf(usePathname());
  const isActive = (href: string) => {
    if (href === "") return section === "";
    if (href === "/matches") return section === "/matches" || /^\/matches\/[0-9a-f-]{36}/.test(section);
    if (href === "/news") return section === "/news" || section.startsWith("/news/");
    return section === href;
  };

  return (
    // على الشاشات الصغيرة/المتوسطة: شريط أفقي بتمرير سلس، والمجموعات لا تنكمش (كان الانكماش يُراكب التسميات)
    <nav
      aria-label="لوحة التحكم"
      className="no-scrollbar -mx-4 flex snap-x scroll-px-4 items-center gap-1 overflow-x-auto overscroll-x-contain px-4 lg:mx-0 lg:snap-none lg:flex-col lg:items-stretch lg:gap-4 lg:overflow-visible lg:px-0"
    >
      {GROUPS.map((group, gi) => (
        <div
          key={group.title}
          className={`flex shrink-0 items-center gap-1 lg:flex-col lg:items-stretch ${
            gi > 0 ? "border-s border-border ps-1 lg:border-s-0 lg:ps-0" : ""
          }`}
        >
          <p className="hidden px-3 pb-1 text-[11px] font-bold text-muted lg:block">{group.title}</p>
          {group.items.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={basePath + item.href}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-btn px-3 py-2 text-sm font-semibold transition lg:gap-2.5 ${
                  active ? "bg-brand/12 text-brand" : "text-body hover:bg-surface-2 hover:text-fg"
                }`}
              >
                <Icon size={17} className={`shrink-0 ${item.gold && !active ? "text-gold" : ""}`} />
                {item.label}
                {item.live && <span className="live-dot ms-auto hidden lg:inline-block" aria-hidden />}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
