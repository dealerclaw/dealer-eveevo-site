/**
 * One Finance Check for the EVEEVO app and this website. The shared copy lives in the app's
 * Firebase (financeProfiles/{uid}); this talks to its financeSync function. Accounts link
 * automatically for the same Google login, otherwise with a 6-digit code typed into the app.
 * Without FINANCE_SYNC_SECRET set, everything here quietly does nothing.
 */
import { ENV } from "./env";

type WebUser = { id: number; email?: string | null; loginMethod?: string | null; emailVerified?: boolean | null };

export type AppProfile = {
  check: { quoteId: number; outcome: number; apr: number | null; creditScore: number | null; band: string | null; applicationUrl: string | null; checkedAt: string; source: "app" | "web" } | null;
  budget: { monthly: number; deposit: number; term: number } | null;
  applications: { applicationId: number; car: string; product: string; monthly: number | null; at: string; source: string }[];
  applicant?: Record<string, any> | null;
  /** Applications the buyer removed from My Finance (in the app or here): hidden on both. */
  removed?: number[];
};

/** A change for the app's copy. `remove`: an application id the buyer took off their list. */
export type AppPatch = { check?: unknown; applicant?: unknown; budget?: unknown; application?: unknown; remove?: number };

export const appSyncEnabled = () => !!ENV.FINANCE_SYNC_SECRET;

async function call(action: string, user: WebUser, extra: Record<string, unknown> = {}): Promise<any | null> {
  if (!appSyncEnabled()) return null;
  // Only a Google login the website has verified may link by email.
  const googleEmail = user.loginMethod === "google" && user.emailVerified !== false && user.email ? user.email : undefined;
  try {
    const res = await fetch(ENV.FINANCE_SYNC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${ENV.FINANCE_SYNC_SECRET}` },
      body: JSON.stringify({ action, webUserId: String(user.id), googleEmail, ...extra }),
      signal: AbortSignal.timeout(8000),
    });
    const j = await res.json().catch(() => null);
    if (!res.ok || !j?.ok) {
      console.error("App finance sync", action, res.status, j?.error ?? "");
      return null;
    }
    return j;
  } catch (e) {
    console.error("App finance sync", action, e instanceof Error ? e.message : e);
    return null;
  }
}

export async function appLinkStatus(user: WebUser): Promise<boolean | null> {
  const j = await call("status", user);
  return j ? !!j.linked : null;
}
export async function appLinkCode(user: WebUser): Promise<{ code: string; minutes: number } | null> {
  const j = await call("code", user);
  return j?.code ? { code: String(j.code), minutes: Number(j.minutes) || 15 } : null;
}
export async function appUnlink(user: WebUser) {
  return !!(await call("unlink", user));
}

const pulled = new Map<number, { at: number; profile: AppProfile | null }>();
/** The shared profile (with the app's personal details), cached two minutes per user. */
export async function appProfile(user: WebUser, fresh = false): Promise<AppProfile | null> {
  const hit = pulled.get(user.id);
  if (!fresh && hit && Date.now() - hit.at < 120e3) return hit.profile;
  const j = await call("get", user);
  const profile = j?.linked ? (j.profile as AppProfile) : null;
  pulled.set(user.id, { at: Date.now(), profile });
  return profile;
}

/** Send a new check, budget, application or removal to the app's copy (never blocks the website). */
export function pushToApp(user: WebUser, patch: AppPatch) {
  pulled.delete(user.id);
  void call("put", user, patch);
}

/** As pushToApp, but waits: true once the app's copy has it. */
export async function pushToAppNow(user: WebUser, patch: AppPatch) {
  pulled.delete(user.id);
  return !!(await call("put", user, patch));
}
