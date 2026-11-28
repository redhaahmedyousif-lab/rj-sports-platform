import Image from "next/image";
import type { Team } from "@/types/database";

/** ألوان حلقة الشعار البديل — محايدة وهادئة (لا تنافس ألوان الحالة) */
const RINGS = ["#22e39a", "#3d7bff", "#8a94a6", "#b4bdcb", "#6fa0ff", "#12b97a"];

function ringFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return RINGS[h % RINGS.length];
}

/** شعار الفريق — الصورة إن وُجدت، وإلا دائرة بحلقة رفيعة والأحرف الأولى (كما في بطاقة الهوية) */
export function TeamCrest({ team, size = 24 }: { team: Team; size?: number }) {
  if (team.logo_url) {
    return <Image src={team.logo_url} alt={team.name} width={size} height={size} className="shrink-0 object-contain" />;
  }

  const initials = team.name.replace(/^(ال|نادي\s+)/, "").trim().slice(0, 2);
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full bg-bg font-display font-bold text-fg"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, size * 0.34),
        boxShadow: `inset 0 0 0 ${size >= 40 ? 1.5 : 1}px ${ringFor(team.id)}`,
      }}
    >
      {size >= 20 ? initials : ""}
    </span>
  );
}
