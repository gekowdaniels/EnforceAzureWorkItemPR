// Computes the next version from Conventional Commits since the last tag,
// then updates version.yaml and CHANGELOG.md. Prints the new version, or nothing if no release is needed.
const { execSync } = require('child_process');
const fs = require('fs');

const sh = cmd => execSync(cmd, { encoding: 'utf8' }).trim();

const current = /version:\s*(\d+)\.(\d+)\.(\d+)/.exec(fs.readFileSync('version.yaml', 'utf8'));
if (!current) throw new Error('version.yaml must contain "version: X.Y.Z"');
let [major, minor, patch] = current.slice(1).map(Number);

let lastTag = '';
try {
  lastTag = sh('git describe --tags --abbrev=0 --match "v[0-9]*.[0-9]*.[0-9]*"');
} catch {}
const range = lastTag ? `${lastTag}..HEAD` : 'HEAD';
const raw = sh(`git log ${range} --pretty=format:%H%x1f%s%x1f%b%x1e`);
const commits = raw
  .split('\x1e')
  .map(s => s.trim())
  .filter(Boolean)
  .map(entry => {
    const [hash, subject, body = ''] = entry.split('\x1f');
    const m = /^(\w+)(\([^)]*\))?(!)?:\s*(.+)$/.exec(subject);
    if (!m) return null;
    return {
      hash: hash.slice(0, 7),
      type: m[1].toLowerCase(),
      scope: m[2] ? m[2].slice(1, -1) : '',
      breaking: Boolean(m[3]) || /BREAKING[ -]CHANGE:/.test(body),
      text: m[4]
    };
  })
  .filter(Boolean)
  .filter(c => !(c.type === 'chore' && c.scope === 'release'));

const sections = {
  feat: 'Features',
  fix: 'Bug Fixes',
  perf: 'Performance',
  refactor: 'Refactoring',
  docs: 'Documentation',
  build: 'Build',
  ci: 'CI'
};
const releasable = commits.filter(c => c.breaking || c.type === 'feat' || c.type === 'fix' || c.type === 'perf');
if (releasable.length === 0) process.exit(0);

if (commits.some(c => c.breaking)) {
  major++; minor = 0; patch = 0;
} else if (commits.some(c => c.type === 'feat')) {
  minor++; patch = 0;
} else {
  patch++;
}
const version = `${major}.${minor}.${patch}`;

function line(c) {
  return `${c.scope ? `**${c.scope}:** ` : ''}${c.text} (${c.hash})`;
}

let entry = `## [${version}] - ${new Date().toISOString().slice(0, 10)}\n`;
const breaking = commits.filter(c => c.breaking);
if (breaking.length) {
  entry += '\n### BREAKING CHANGES\n' + breaking.map(c => `- ${line(c)}`).join('\n') + '\n';
}
for (const [type, title] of Object.entries(sections)) {
  const items = commits.filter(c => c.type === type);
  if (items.length) entry += `\n### ${title}\n` + items.map(c => `- ${line(c)}`).join('\n') + '\n';
}

const changelog = fs.readFileSync('CHANGELOG.md', 'utf8');
const idx = changelog.indexOf('\n## [');
const updated = idx === -1 ? `${changelog}\n${entry}` : `${changelog.slice(0, idx)}\n${entry}${changelog.slice(idx)}`;
fs.writeFileSync('CHANGELOG.md', updated);
fs.writeFileSync('version.yaml', `version: ${version}\n`);
console.log(version);
