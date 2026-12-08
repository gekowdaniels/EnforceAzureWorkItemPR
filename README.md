# EnforceAzureWorkItemPR
The action enforces Azure WorkItem is attached to a pull request: the PR description must contain `AB#<work item number>`, and that work item must exist in Azure DevOps (and not be `Closed`/`Removed`).

## Usage

```yaml
name: Enforce Azure Work Item
on:
  pull_request:
    types: [opened, edited, reopened, synchronize, labeled, unlabeled]

permissions:
  contents: read
  pull-requests: write   # add the override label on bypass
  issues: write          # labels API

jobs:
  enforce:
    runs-on: ubuntu-latest
    steps:
      - uses: gekowdaniels/EnforceAzureWorkItemPR@main
        with:
          azdo-org-url: https://dev.azure.com/my-org
          azdo-project: MyProject            # optional
          azdo-token: ${{ secrets.AZDO_TOKEN }}
          github-token: ${{ secrets.ENFORCE_GH_TOKEN }}   # needed for custom properties; defaults to github.token
          opt-in-property: enforce-azure-workitem          # optional
          bypass-users: |
            dependabot[bot]
            renovate[bot]
```

## Inputs

| Input | Required | Description |
|---|---|---|
| `azdo-org-url` | yes | Azure DevOps org URL |
| `azdo-project` | no | Project name; org-wide lookup when omitted |
| `azdo-token` | yes | Azure DevOps PAT |
| `github-token` | no | Defaults to `github.token` |
| `opt-in-property` | no | Boolean repository custom property. When set, enforcement runs only if it is `true`; `false`/unset skips |
| `fail-on-closed` | no | Default `true`: fail if the work item is `Closed`/`Removed`. Set `false` to only require existence |
| `bypass-users` | no | Comma/newline list of users or bots whose PRs bypass enforcement |

Outputs: `skipped`, `work-item-ids`.

## Bypass / override

Enforcement is skipped when **either** the PR author is in `bypass-users` **or** the PR carries the label `OverrideEnforceAzureWorkitem`. When a bypass-listed author skips, the action adds that label to the PR as an audit trail (requires `pull-requests: write` and `issues: write`; a failure to label only warns).

## Setting up tokens

### 1. GitHub token
1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → *Generate new token*.
2. Under *Repository access* choose **Only select repositories** and pick the repositories that run this action.
3. Repository permissions:
   - **Metadata: Read** (mandatory)
   - **Pull requests: Read and write**
   - **Issues: Read and write** (labels)
   - **Repository custom properties: Read** (only if using `opt-in-property`)
4. Store it as a repository/org secret (e.g. `ENFORCE_GH_TOKEN`).

To add the token to the Azure DevOps GitHub connection: Azure DevOps → *Project settings → GitHub connections → New connection*, authenticate with GitHub using the token (Personal access token option), then **select the repositories** that should have access.

### 2. Azure DevOps token
Azure DevOps → User settings → **Personal access tokens** → New token, scope **Work Items: Read**. Store it as secret `AZDO_TOKEN`.

## Releases and commits

Commits (squash-merge PR titles are validated by `pr-title.yml`) follow [Conventional Commits](https://www.conventionalcommits.org/): `feat:` → minor, `fix:`/`perf:` → patch, `!` or `BREAKING CHANGE:` → major. On each merge to `main`, `.github/workflows/release.yml` runs `scripts/release.js`, which bumps `version.yaml`, prepends the changes to `CHANGELOG.md`, and tags `vX.Y.Z` plus the moving major tag `vX`. Merges containing only `docs`/`chore`/`ci`/`test` commits do not release.

## Development

```
npm ci
npm test
npm run build   # bundles to dist/ — commit dist/
```
