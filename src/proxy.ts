import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // كل الصفحات ما عدا الملفات الثابتة والصور و webhooks
  matcher: ["/((?!_next/static|_next/image|favicon.ico|ads.txt|api/webhooks|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
