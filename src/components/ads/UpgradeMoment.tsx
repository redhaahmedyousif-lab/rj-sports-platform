"use client";

import { useEffect, useState } from "react";
import type { MatchStatus } from "@/types/database";
import { isUpgradeMoment } from "@/lib/utils/match";
import { PremiumPromo } from "./PremiumPromo";

const SESSION_KEY = "gm_upgrade_shown";

/**
 * قاعدة «عدم الإزعاج»: بطاقة الترقية تظهر مرة واحدة في الجلسة،
 * بين الشوطين أو بعد صافرة النهاية فقط — وتحت المشغّل لا فوق البث.
 */
export function UpgradeMoment({ status, isPremium }: { status: MatchStatus; isPremium: boolean }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isPremium || !isUpgradeMoment(status)) return;
    try {
      if (sessionStorage.getItem(SESSION_KEY)) return;
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* بدون تخزين: نعرضها مرة في هذه الصفحة فقط */
    }
    setVisible(true);
  }, [status, isPremium]);

  if (!visible) return null;
  return (
    <div className="relative">
      <PremiumPromo compact onLater={() => setVisible(false)} />
    </div>
  );
}
