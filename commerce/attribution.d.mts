export interface TouchRecord {
  source: string;
  medium: string;
  campaign?: string;
  landing: string;
  seenAt: string;
  ts: number;
}
export function cleanLandingPath(pathname: string): string;
export function isInternalHost(hostname: string): boolean;
export function classifyReferrer(referrer: string): { source: string; medium: string } | null;
export function classifyVisit(input: { search?: string; pathname?: string; referrer?: string; now?: number }): TouchRecord & { explicit: boolean };
export function captureTouchAttribution(input: { local?: Storage | null; session?: Storage | null; search?: string; pathname?: string; referrer?: string; now?: number }): { first: TouchRecord; last: TouchRecord };
export function readCheckoutTouchAttributes(input: { local?: Storage | null; session?: Storage | null; now?: number }): { key: string; value: string }[];
