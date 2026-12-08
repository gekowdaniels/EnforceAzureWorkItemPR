import * as core from '@actions/core';
import * as github from '@actions/github';
import { run } from '../src/run';

jest.mock('@actions/core');
jest.mock('@actions/github');

const addLabels = jest.fn();
const request = jest.fn();
const inputs: Record<string, string> = {};

function setup(pr: Record<string, unknown>, extra: Record<string, string> = {}) {
  Object.assign(inputs, {
    'azdo-org-url': 'https://dev.azure.com/o',
    'azdo-token': 't',
    'github-token': 'g',
    'fail-on-closed': 'true',
    ...extra
  });
  (core.getInput as jest.Mock).mockImplementation((n: string) => inputs[n] ?? '');
  (core.getBooleanInput as jest.Mock).mockImplementation((n: string) => inputs[n] === 'true');
  (github.getOctokit as jest.Mock).mockReturnValue({ request, rest: { issues: { addLabels } } });
  Object.defineProperty(github, 'context', {
    configurable: true,
    value: { repo: { owner: 'o', repo: 'r' }, payload: { pull_request: pr } }
  });
}

const fetchMock = jest.fn();

beforeEach(() => {
  jest.resetAllMocks();
  for (const k of Object.keys(inputs)) delete inputs[k];
  global.fetch = fetchMock as unknown as typeof fetch;
});

const ok = (state: string) => ({ status: 200, ok: true, json: async () => ({ fields: { 'System.State': state } }) });

it('fails when no work item in body', async () => {
  setup({ number: 1, body: 'nothing', labels: [], user: { login: 'a' } });
  await run();
  expect(core.setFailed).toHaveBeenCalledWith(expect.stringContaining('No Azure DevOps work item'));
});

it('passes with a valid work item', async () => {
  setup({ number: 1, body: 'AB#5', labels: [], user: { login: 'a' } });
  fetchMock.mockResolvedValue(ok('Active'));
  await run();
  expect(core.setFailed).not.toHaveBeenCalled();
  expect(core.setOutput).toHaveBeenCalledWith('work-item-ids', '5');
});

it('fails for a closed work item', async () => {
  setup({ number: 1, body: 'AB#5', labels: [], user: { login: 'a' } });
  fetchMock.mockResolvedValue(ok('Closed'));
  await run();
  expect(core.setFailed).toHaveBeenCalledWith(expect.stringContaining("state 'Closed'"));
});

it('skips and labels for a bypass user', async () => {
  setup({ number: 7, body: '', labels: [], user: { login: 'dependabot[bot]' } }, { 'bypass-users': 'dependabot[bot]' });
  await run();
  expect(core.setOutput).toHaveBeenCalledWith('skipped', 'true');
  expect(addLabels).toHaveBeenCalledWith(expect.objectContaining({ issue_number: 7, labels: ['OverrideEnforceAzureWorkitem'] }));
  expect(core.setFailed).not.toHaveBeenCalled();
});

it('warns when labeling fails', async () => {
  setup({ number: 7, body: '', labels: [], user: { login: 'bot' } }, { 'bypass-users': 'bot' });
  addLabels.mockRejectedValue(new Error('denied'));
  await run();
  expect(core.warning).toHaveBeenCalled();
});

it('skips when opt-in property is false', async () => {
  setup({ number: 1, body: '', labels: [], user: { login: 'a' } }, { 'opt-in-property': 'gate' });
  request.mockResolvedValue({ data: [{ property_name: 'gate', value: 'false' }] });
  await run();
  expect(core.setOutput).toHaveBeenCalledWith('skipped', 'true');
  expect(core.setFailed).not.toHaveBeenCalled();
});

it('skips with the override label', async () => {
  setup({ number: 1, body: '', labels: [{ name: 'OverrideEnforceAzureWorkitem' }], user: { login: 'a' } });
  await run();
  expect(addLabels).not.toHaveBeenCalled();
  expect(core.setFailed).not.toHaveBeenCalled();
});

it('fails outside pull requests', async () => {
  setup(undefined as unknown as Record<string, unknown>);
  await run();
  expect(core.setFailed).toHaveBeenCalled();
});
