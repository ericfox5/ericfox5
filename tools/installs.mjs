// Writes one download-count file per project for the "downloads" badges in the README, plus total.json for the
// "Total Project Downloads" badge (every public repo of the account that has releases).
// A download = one download of the project's installer, added up over every release. Data files, checksum files and
// update-only installers are not counted, so one person installing a five-file release counts once.
// Run from the repo root:  node tools/installs.mjs      (uses GITHUB_TOKEN if set; the daily workflow sets it)
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';

const OWNER = 'ericfox5';
// repo -> badge colour (same colours as the repo's other badges in the README)
const REPOS = {
  'fcs-mod-companion': '145a33',
  'madden-25-ps3-UFL-mod': '0c2340',
  'division-3-football-mod': '145a33',
  'division-2-football-mod': '145a33',
  'naia-football-mod': '145a33',
  'madden25-ps3-draft-patch': '1f6feb',
  'CP-Chilled-DS-Patch': '1c8fd6',
  'CFBR-roster-patch': 'b3202a',
  'fcs-ps3-patcher': '145a33',
  'madden25-ps3-2026-roster': '1f6feb',
};
const isInstaller = (name) => /\.exe$/i.test(name) && !/update/i.test(name);
const isZip = (name) => /\.zip$/i.test(name);

const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'install-count' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function assets(repo) {
  const out = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`https://api.github.com/repos/${OWNER}/${repo}/releases?per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`${repo}: GitHub answered ${res.status}`);
    const releases = await res.json();
    for (const r of releases) if (!r.draft) out.push(...r.assets);
    if (releases.length < 100) return out;
  }
}

async function count(repo) {
  const all = await assets(repo);
  // installers if the project ships one, otherwise its zip download
  const counted = all.some((a) => isInstaller(a.name)) ? all.filter((a) => isInstaller(a.name)) : all.filter((a) => isZip(a.name));
  return counted.reduce((n, a) => n + a.download_count, 0);
}

async function publicRepos() {
  const out = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`https://api.github.com/users/${OWNER}/repos?type=owner&per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`repo list: GitHub answered ${res.status}`);
    const repos = await res.json();
    out.push(...repos.filter((r) => !r.private && !r.fork).map((r) => r.name));
    if (repos.length < 100) return out;
  }
}

mkdirSync('assets/installs', { recursive: true });
let grand = 0;
const counts = {};
for (const repo of await publicRepos()) {
  const total = await count(repo);
  grand += total;
  counts[repo] = total;
  if (total) console.log(`${repo}: ${total}`);
  if (REPOS[repo]) writeFileSync(`assets/installs/${repo}.json`, JSON.stringify({ schemaVersion: 1, label: 'downloads', message: total.toLocaleString('en-US'), color: REPOS[repo] }) + '\n');
}
writeFileSync('assets/installs/total.json', JSON.stringify({ schemaVersion: 1, label: 'Total Project Downloads', message: grand.toLocaleString('en-US'), color: '6f42c1' }) + '\n');
console.log(`total: ${grand}`);

// keep the README's project table ordered by downloads (rows without releases stay last, in their own order)
const readme = readFileSync('README.md', 'utf8');
const open = readme.indexOf('  <tr>', readme.indexOf('</tr>', readme.indexOf('<table>')));
const close = readme.indexOf('</table>');
const rows = readme.slice(open, close).split('</tr>').map((r) => r.trim()).filter(Boolean).map((r) => '  ' + r + '\n  </tr>');
const of = (r) => counts[r.match(/github\.com\/ericfox5\/([^"\/]+)/)?.[1]] ?? 0;
const sorted = rows.map((r, i) => [r, i]).sort((a, b) => of(b[0]) - of(a[0]) || a[1] - b[1]).map((x) => x[0]);
writeFileSync('README.md', readme.slice(0, open) + sorted.join('\n\n') + '\n' + readme.slice(close));
