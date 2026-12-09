# Changelog

All notable changes to this project are documented here. Entries are generated on each merge to `main`
from [Conventional Commits](https://www.conventionalcommits.org/) and the version in `version.yaml`
follows [Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-12-08

### Features
- Enforce that a PR description contains `AB#<work item>` and that it exists in Azure DevOps.
- `opt-in-property` repository custom property to gate enforcement.
- `bypass-users` list and `OverrideEnforceAzureWorkitem` label to skip enforcement.
- `fail-on-closed` option to fail on `Closed`/`Removed` work items.
