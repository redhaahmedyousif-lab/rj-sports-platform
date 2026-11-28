import { getMatchById } from "@/lib/data/matches";
import { getSiteUrl } from "@/lib/utils/url";

/**
 * «ذكّرني بالصافرة»: ملف تقويم (.ics) بموعد المباراة وتنبيه قبل 15 دقيقة.
 * يعمل على كل الأجهزة (iOS/Android/Outlook/Google) بدون حساب أو إشعارات.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const match = await getMatchById(id);
  if (!match) return new Response("Not found", { status: 404 });

  const start = new Date(match.kickoff_at);
  const end = new Date(start.getTime() + 2 * 3600_000);
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  const url = `${await getSiteUrl()}/match/${match.id}`;
  const title = `${match.home_team.name} ضد ${match.away_team.name}`;

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GoalMood plus//AR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${match.id}@goalmood-plus`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(`⚽ ${title}`)}`,
    `DESCRIPTION:${esc(`${match.league.name}${match.round ? ` · ${match.round}` : ""}\nالصافرة قريبة.. جهّز مزاجك.\n${url}`)}`,
    ...(match.venue ? [`LOCATION:${esc(match.venue)}`] : []),
    `URL:${url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT15M",
    `DESCRIPTION:${esc(`${title} بعد 15 دقيقة`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="goalmood-${match.id.slice(0, 8)}.ics"`,
      "Cache-Control": "private, max-age=60",
    },
  });
}
