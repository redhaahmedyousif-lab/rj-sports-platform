/**
 * ads.txt — مطلوب لتفعيل Google AdSense (يُثبت أن الناشر مخوّل ببيع إعلانات الموقع).
 * يُولَّد من NEXT_PUBLIC_ADSENSE_CLIENT (ca-pub-XXXX → pub-XXXX). بدونه: ملف فارغ.
 */
export const dynamic = "force-static";

export function GET() {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "";
  const pub = /^ca-(pub-\d{10,20})$/.exec(client)?.[1];
  const body = pub ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n` : "";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
