export type WorkItemResult =
  | { ok: true; id: number; state: string }
  | { ok: false; id: number; reason: string };

const INVALID_STATES = ['closed', 'removed'];

export async function validateWorkItem(
  orgUrl: string,
  project: string | undefined,
  id: number,
  token: string,
  fetchImpl: typeof fetch = fetch,
  failOnClosed = true
): Promise<WorkItemResult> {
  let base = orgUrl;
  while (base.endsWith('/')) base = base.slice(0, -1);
  const scope = project ? `/${encodeURIComponent(project)}` : '';
  const url = `${base}${scope}/_apis/wit/workitems/${id}?fields=System.State&api-version=7.1`;
  const auth = Buffer.from(`:${token}`).toString('base64');

  const res = await fetchImpl(url, {
    headers: { Authorization: `Basic ${auth}`, Accept: 'application/json' },
    redirect: 'manual'
  });

  if (res.status === 404) {
    return { ok: false, id, reason: `Work item ${id} was not found in Azure DevOps.` };
  }
  if (res.status === 401 || res.status === 403 || (res.status >= 300 && res.status < 400)) {
    throw new Error(
      `Azure DevOps rejected the token (HTTP ${res.status}). Check azdo-token and its Work Items (Read) scope.`
    );
  }
  if (!res.ok) {
    throw new Error(`Azure DevOps request failed for work item ${id} (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as { fields?: Record<string, string> };
  const state = data.fields?.['System.State'] ?? 'Unknown';
  if (failOnClosed && INVALID_STATES.includes(state.toLowerCase())) {
    return { ok: false, id, reason: `Work item ${id} is in state '${state}'.` };
  }
  return { ok: true, id, state };
}
