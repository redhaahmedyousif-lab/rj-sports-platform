import { timingSafeEqual } from "node:crypto";
import { runSync } from "@/lib/sync/engine";

/**
 * مسار المزامنة المجدولة (Vercel Cron — vercel.json ← crons).
 * محمي بـ CRON_SECRET: Vercel يرسله تلقائياً في ترويسة Authorization: Bearer <CRON_SECRET>.
 * بدون CRON_SECRET مضبوط يرفض المسار كل الطلبات.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300; // عدة بطولات × صفحات المزوّد

function authorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16 || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!authorized(request.headers.get("authorization"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const summary = await runSync({ trigger: "cron" });
    return Response.json(summary, { status: summary.status === "error" ? 500 : 200 });
  } catch (e) {
    console.error("[cron sync]", (e as Error).message);
    return Response.json({ error: "sync_failed" }, { status: 500 });
  }
}
