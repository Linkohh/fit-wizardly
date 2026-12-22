import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/authStore';

/**
 * Explicit agreement to store health and fitness data in the account (GDPR Art. 9;
 * docs/store/GDPR_PRE_REVIEW.md row 9.3). Nothing syncs without it. It is saved on the
 * account itself, so it is proof of consent, follows the person to other devices and
 * is deleted with the account. Raise the version if what the person agrees to changes.
 */
export const HEALTH_CONSENT_VERSION = 1;
const FIELD = 'health_sync_consent';

export interface HealthSyncConsent {
  version: number;
  givenAt: string;
}

export function healthSyncConsent(user: User | null): HealthSyncConsent | null {
  const value = user?.user_metadata?.[FIELD] as Partial<HealthSyncConsent> | null | undefined;
  return value?.version === HEALTH_CONSENT_VERSION && typeof value.givenAt === 'string'
    ? { version: value.version, givenAt: value.givenAt }
    : null;
}

async function save(value: HealthSyncConsent | null): Promise<void> {
  const { data, error } = await supabase.auth.updateUser({ data: { [FIELD]: value } });
  if (error) throw error;
  useAuthStore.setState({ user: data.user });
}

export function grantHealthSyncConsent(): Promise<void> {
  return save({ version: HEALTH_CONSENT_VERSION, givenAt: new Date().toISOString() });
}

export function withdrawHealthSyncConsent(): Promise<void> {
  return save(null);
}
