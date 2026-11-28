// Draws one language bar per repo from GitHub's own language byte counts (the numbers behind the bar on each repo page).
// Run from the repo root to refresh them:  node tools/langbars.mjs      (needs the gh CLI, signed in)
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const OWNER = 'ericfox5';
const REPOS = ['fcs-mod-companion', 'madden-25-ps3-UFL-mod', 'madden25-ps3-draft-patch', 'CP-Chilled-DS-Patch', 'nr2003-controller-revamp', 'college-football-roster-scraper-apify'];
// GitHub's colours for these languages (github-linguist languages.yml)
const COLOUR = { TypeScript: '#3178c6', JavaScript: '#f1e05a', HTML: '#e34c26', CSS: '#663399', Python: '#3572A5', PowerShell: '#012456', Batchfile: '#C1F12E', Dockerfile: '#384d54', 'Inno Setup': '#264b99' };
const W = 330, BAR_Y = 2, BAR_H = 10, GAP = 2;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

mkdirSync('assets', { recursive: true });
for (const repo of REPOS) {
  const bytes = JSON.parse(execFileSync('gh', ['api', `repos/${OWNER}/${repo}/languages`], { encoding: 'utf8' }));
  const total = Object.values(bytes).reduce((a, b) => a + b, 0);
  const langs = Object.entries(bytes).map(([name, n]) => ({ name, share: n / total })).sort((a, b) => b.share - a.share);
  // the bar: one segment per language, at least 2px wide so small ones still show
  let x = 0; const segs = [];
  const widths = langs.map((l) => Math.max(2, l.share * (W - GAP * (langs.length - 1))));
  const scale = (W - GAP * (langs.length - 1)) / widths.reduce((a, b) => a + b, 0);
  langs.forEach((l, i) => { const w = widths[i] * scale; segs.push(`<rect x="${x.toFixed(1)}" y="${BAR_Y}" width="${w.toFixed(1)}" height="${BAR_H}" fill="${COLOUR[l.name] ?? '#8b949e'}"><title>${esc(l.name)} ${(l.share * 100).toFixed(1)}%</title></rect>`); x += w + GAP; });
  // the legend: the top three languages with their share
  let lx = 0; const legend = [];
  for (const l of langs.slice(0, 3)) {
    const label = `${l.name} ${(l.share * 100).toFixed(1)}%`;
    legend.push(`<circle cx="${lx + 4}" cy="27" r="4" fill="${COLOUR[l.name] ?? '#8b949e'}"/><text x="${lx + 12}" y="31">${esc(label)}</text>`);
    lx += 12 + label.length * 5.9 + 10;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="38" viewBox="0 0 ${W} 38" role="img" aria-label="${esc(langs.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join(', '))}">
<clipPath id="r"><rect x="0" y="${BAR_Y}" width="${W}" height="${BAR_H}" rx="5"/></clipPath>
<g clip-path="url(#r)">${segs.join('')}</g>
<g font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif" font-size="11" fill="#8b949e">${legend.join('')}</g>
</svg>
`;
  writeFileSync(`assets/lang-${repo}.svg`, svg);
  console.log(repo, langs.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join(' · '));
}
