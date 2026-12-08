// Writes one install-count file per mod for the "installs" badges in the README.
// An install = one download of the mod's installer, added up over every release. Data files, checksum files and
// update-only installers are not counted, so one person installing a five-file release counts once.
// Run from the repo root:  node tools/installs.mjs      (uses GITHUB_TOKEN if set; the daily workflow sets it)
import { writeFileSync, mkdirSync } from 'node:fs';

const OWNER = 'ericfox5';
// repo -> badge colour (same colours as the repo's other badges in the README)
const REPOS = {
  'fcs-mod-companion': '145a33',
  'madden-25-ps3-UFL-mod': '0c2340',
  'division-3-football-mod': '145a33',
  'division-2-football-mod': '145a33',
  'madden25-ps3-draft-patch': '1f6feb',
  'CP-Chilled-DS-Patch': '1c8fd6',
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

mkdirSync('assets/installs', { recursive: true });
for (const [repo, color] of Object.entries(REPOS)) {
  const all = await assets(repo);
  // installers if the mod ships one, otherwise its zip download
  const counted = all.some((a) => isInstaller(a.name)) ? all.filter((a) => isInstaller(a.name)) : all.filter((a) => isZip(a.name));
  const total = counted.reduce((n, a) => n + a.download_count, 0);
  writeFileSync(`assets/installs/${repo}.json`, JSON.stringify({ schemaVersion: 1, label: 'installs', message: total.toLocaleString('en-US'), color }) + '\n');
  console.log(`${repo}: ${total}`);
}
