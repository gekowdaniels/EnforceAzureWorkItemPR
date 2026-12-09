export const OVERRIDE_LABEL = 'OverrideEnforceAzureWorkitem';

export type SkipReason = 'opt-in-disabled' | 'bypass-user' | 'override-label';

export function parseList(input: string): string[] {
  return input
    .split(/[,\n]/)
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
}

export interface PolicyContext {
  optInProperty?: string;
  optInValue?: string | string[] | null;
  author: string;
  bypassUsers: string[];
  labels: string[];
}

// Returns why enforcement should be skipped, or undefined when it must run.
export function getSkipReason(ctx: PolicyContext): SkipReason | undefined {
  if (ctx.optInProperty && String(ctx.optInValue ?? '').toLowerCase() !== 'true') {
    return 'opt-in-disabled';
  }
  if (ctx.labels.some(l => l.toLowerCase() === OVERRIDE_LABEL.toLowerCase())) {
    return 'override-label';
  }
  if (ctx.bypassUsers.includes(ctx.author.toLowerCase())) {
    return 'bypass-user';
  }
  return undefined;
}
