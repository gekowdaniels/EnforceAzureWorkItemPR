import * as core from '@actions/core';
import * as github from '@actions/github';
import { validateWorkItem } from './azdo';
import { parseWorkItemIds } from './parse';
import { OVERRIDE_LABEL, getSkipReason, parseList } from './policy';

async function run(): Promise<void> {
  const pr = github.context.payload.pull_request;
  if (!pr) {
    core.setFailed('This action only runs on pull_request or pull_request_target events.');
    return;
  }

  const orgUrl = core.getInput('azdo-org-url', { required: true });
  const project = core.getInput('azdo-project') || undefined;
  const azdoToken = core.getInput('azdo-token', { required: true });
  const octokit = github.getOctokit(core.getInput('github-token'));
  const { owner, repo } = github.context.repo;
  const optInProperty = core.getInput('opt-in-property') || undefined;

  let optInValue: string | string[] | null | undefined;
  if (optInProperty) {
    const { data } = await octokit.request('GET /repos/{owner}/{repo}/properties/values', {
      owner,
      repo
    });
    optInValue = data.find(p => p.property_name === optInProperty)?.value;
  }

  const labels: string[] = (pr.labels ?? []).map((l: { name: string }) => l.name);
  const author: string = pr.user?.login ?? '';
  const reason = getSkipReason({
    optInProperty,
    optInValue,
    author,
    bypassUsers: parseList(core.getInput('bypass-users')),
    labels
  });

  if (reason) {
    core.info(`Skipping Azure work item enforcement (${reason}).`);
    core.setOutput('skipped', 'true');
    if (reason === 'bypass-user') {
      try {
        await octokit.rest.issues.addLabels({
          owner,
          repo,
          issue_number: pr.number,
          labels: [OVERRIDE_LABEL]
        });
      } catch (e) {
        core.warning(`Could not add the '${OVERRIDE_LABEL}' label: ${(e as Error).message}`);
      }
    }
    return;
  }
  core.setOutput('skipped', 'false');

  const ids = parseWorkItemIds(pr.body);
  if (ids.length === 0) {
    core.setFailed(
      `No Azure DevOps work item found. Add AB#<work item number> to the PR description, or add the '${OVERRIDE_LABEL}' label to override.`
    );
    return;
  }

  const failOnClosed = core.getBooleanInput('fail-on-closed');
  const results = await Promise.all(
    ids.map(id => validateWorkItem(orgUrl, project, id, azdoToken, fetch, failOnClosed))
  );
  const failures = results.filter(r => !r.ok);
  if (failures.length > 0) {
    core.setFailed(failures.map(f => (f.ok ? '' : f.reason)).join('\n'));
    return;
  }
  core.setOutput('work-item-ids', ids.join(','));
  core.info(`Validated Azure work item(s): ${ids.map(i => `AB#${i}`).join(', ')}`);
}

run().catch(err => core.setFailed(err instanceof Error ? err.message : String(err)));
