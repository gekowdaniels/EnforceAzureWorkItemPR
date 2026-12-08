import { validateWorkItem } from '../src/azdo';
import { parseWorkItemIds } from '../src/parse';
import { getSkipReason, parseList } from '../src/policy';

describe('parseWorkItemIds', () => {
  it('finds unique ids case-insensitively', () => {
    expect(parseWorkItemIds('Fixes AB#12 and ab#34, AB#12')).toEqual([12, 34]);
  });
  it('ignores non-matches', () => {
    expect(parseWorkItemIds('see #12 or XAB#5')).toEqual([]);
    expect(parseWorkItemIds(null)).toEqual([]);
  });
});

describe('getSkipReason', () => {
  const base = { author: 'alice', bypassUsers: parseList('Dependabot[bot],\nrenovate[bot]'), labels: [] };
  it('enforces by default', () => expect(getSkipReason(base)).toBeUndefined());
  it('skips when opt-in property is not true', () => {
    expect(getSkipReason({ ...base, optInProperty: 'x', optInValue: null })).toBe('opt-in-disabled');
    expect(getSkipReason({ ...base, optInProperty: 'x', optInValue: 'false' })).toBe('opt-in-disabled');
    expect(getSkipReason({ ...base, optInProperty: 'x', optInValue: 'true' })).toBeUndefined();
  });
  it('skips bypass users case-insensitively', () => {
    expect(getSkipReason({ ...base, author: 'dependabot[bot]' })).toBe('bypass-user');
  });
  it('skips with override label', () => {
    expect(getSkipReason({ ...base, labels: ['overrideenforceazureworkitem'] })).toBe('override-label');
  });
});

describe('validateWorkItem', () => {
  const mk = (status: number, body: unknown = {}) =>
    (async () => ({ status, ok: status >= 200 && status < 300, json: async () => body })) as unknown as typeof fetch;

  it('accepts active work item', async () => {
    const r = await validateWorkItem('https://dev.azure.com/o/', 'p', 1, 't', mk(200, { fields: { 'System.State': 'Active' } }));
    expect(r.ok).toBe(true);
  });
  it('rejects closed work item', async () => {
    const r = await validateWorkItem('https://dev.azure.com/o', undefined, 1, 't', mk(200, { fields: { 'System.State': 'Closed' } }));
    expect(r.ok).toBe(false);
  });
  it('allows closed work item when failOnClosed is false', async () => {
    const r = await validateWorkItem('https://dev.azure.com/o', undefined, 1, 't', mk(200, { fields: { 'System.State': 'Closed' } }), false);
    expect(r.ok).toBe(true);
  });
  it('rejects missing work item', async () => {
    expect((await validateWorkItem('https://dev.azure.com/o', 'p', 1, 't', mk(404))).ok).toBe(false);
  });
  it('throws on auth failure', async () => {
    await expect(validateWorkItem('https://dev.azure.com/o', 'p', 1, 't', mk(401))).rejects.toThrow(/token/);
  });
});
