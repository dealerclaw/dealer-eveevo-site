/**
 * One-click finance: at most five cars with Evolution Funding at once (so My Car Credit isn't
 * flooded), counting the website's applications and the linked app's. A car the buyer removes
 * from My Finance stops counting. Pure helpers, so they're easy to test.
 */

export const MAX_CARS = 5;
export const LIMIT_MESSAGE =
  "You can have up to 5 cars with our finance partner at once. Remove one in My Finance to apply for this car.";

type Row = { responseData: unknown };

/** Evolution's application id on a website application row (null for a pre-approval check). */
export function applicationIdOf(row: Row): number | null {
  const id = Number((row.responseData as any)?.proposal?.applicationId);
  return id > 0 ? id : null;
}

/** Removed from My Finance (we asked My Car Credit to withdraw it). */
export function isRemoved(row: Row): boolean {
  return !!(row.responseData as any)?.removedAt;
}

/**
 * Applications still going: the website's (not removed) plus the app's (not removed there or here).
 * Each id once.
 */
export function activeApplicationIds(
  rows: Row[],
  appApplications: { applicationId: number }[] = [],
  appRemoved: number[] = [],
): number[] {
  const removed = new Set<number>(appRemoved.map(Number));
  for (const r of rows) {
    const id = applicationIdOf(r);
    if (id && isRemoved(r)) removed.add(id);
  }
  const ids = new Set<number>();
  for (const r of rows) {
    const id = applicationIdOf(r);
    if (id && !removed.has(id)) ids.add(id);
  }
  for (const a of appApplications) {
    const id = Number(a.applicationId);
    if (id > 0 && !removed.has(id)) ids.add(id);
  }
  return Array.from(ids);
}

/** Whether one more car may be sent, given the applications still going. */
export function canApplyForAnother(activeCount: number): boolean {
  return activeCount < MAX_CARS;
}

/** The email asking My Car Credit to withdraw an application the buyer removed. */
export function withdrawEmail(p: { applicationId: number; name: string; email: string; car: string; quoteId?: string | null }) {
  const lines = [
    "Hello My Car Credit team,",
    "",
    "A customer has removed this car from their finance list on EVEEVO. Please withdraw the application.",
    "",
    `Application reference: ${p.applicationId}`,
    ...(p.quoteId ? [`Quote reference: ${p.quoteId}`] : []),
    `Car: ${p.car}`,
    `Customer: ${p.name || "Not given"}`,
    `Customer email: ${p.email || "Not given"}`,
    "",
    "Their other applications aren't affected.",
    "",
    "Thank you,",
    "EVEEVO",
  ];
  return { subject: `Please withdraw finance application ${p.applicationId}`, text: lines.join("\n") };
}
