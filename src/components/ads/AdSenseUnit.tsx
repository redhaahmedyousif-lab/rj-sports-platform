"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/**
 * وحدة Google AdSense داخل حاوية بحجم ثابت (يحجزها BannerAd مسبقاً) — لا قفز في التخطيط (CLS = 0).
 * السكربت يُحمَّل مرة واحدة في الـ layout (afterInteractive) ولغير المشتركين فقط.
 */
export function AdSenseUnit({ client, slot }: { client: string; slot: string }) {
  const pushed = useRef(false);

  useEffect(() => {
    if (pushed.current) return;
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* مانع إعلانات أو السكربت لم يُحمَّل — تبقى المساحة فارغة بحجمها دون كسر الصفحة */
    }
  }, []);

  return (
    <ins
      className="adsbygoogle block size-full"
      style={{ display: "block" }}
      data-ad-client={client}
      data-ad-slot={slot}
      data-ad-format="auto"
      data-full-width-responsive="true"
    />
  );
}
