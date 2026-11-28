import { apiFootball } from "./api-football";
import { apiNinjas } from "./api-ninjas";
import type { ProviderId, SyncProvider } from "./types";

/** سجل المزوّدين — إضافة مزوّد جديد = محوّل جديد هنا فقط */
export const SYNC_PROVIDERS: Record<ProviderId, SyncProvider> = {
  "api-football": apiFootball,
  "api-ninjas": apiNinjas,
};

export function getProvider(id: string | null | undefined): SyncProvider | null {
  return id && id in SYNC_PROVIDERS ? SYNC_PROVIDERS[id as ProviderId] : null;
}
