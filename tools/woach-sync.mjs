// Brings the goals Tito confirmed in Woach into the cup.
// node tools/woach-sync.mjs claims.jsonl answers.jsonl cup-now.json
// Changes only the WOACH line (and the update date) in index.html. cup-now.json is the ranking Woach shows.
import fs from 'node:fs';
const [,, cf, af, out] = process.argv, page = new URL('../index.html', import.meta.url);
const rows = f => { const t = fs.readFileSync(f, 'utf8').trim(); if (!t) return []; let v; try { v = JSON.parse(t); } catch { v = t.split('\n').filter(l => l.trim()).map(l => JSON.parse(l)); } if (v.docs) v = v.docs; return (Array.isArray(v) ? v : [v]).filter(x => x && x.id && x.data); };
const claims = rows(cf), answers = new Map(rows(af).map(x => [x.id, x.data]));
let s = fs.readFileSync(page, 'utf8');
const cut = (a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw Error('missing in the page: ' + a); return s.slice(i, j); };
const names = [...cut('const PLAYERS = [', '\n];').matchAll(/\{name:'([^']+)'/g)].map(m => m[1]);
const best = {};
for (const { id, data: c } of claims) {
  const a = answers.get(id);
  if (!a || a.st !== 'ok' || a.rider !== c.rider || !(a.at >= c.at) || !names.includes(c.rider)) continue;
  const g = [...new Set((Array.isArray(c.goals) ? c.goals : []).map(x => x && x.id).filter(Boolean))].slice(0, 12), h = g.filter(x => (a.hit || []).includes(x));
  if (!best[c.rider] || a.at > best[c.rider].at) best[c.rider] = { at: a.at, v: [g.length, h.length] }; // two accounts on one rider: the last one confirmed counts
}
const W = Object.fromEntries(names.filter(n => best[n]?.v[0]).map(n => [n, best[n].v])), line = 'const WOACH = ' + JSON.stringify(W) + ';', re = /^const WOACH = .*;$/m;
if (!re.test(s)) throw Error('no WOACH line in the page');
const changed = s.match(re)[0] !== line;
if (changed) {
  s = s.replace(re, () => line).replace(/^const UPDATED = '.*';$/m, `const UPDATED = '${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Amsterdam' }).format(new Date()).replace('Sept', 'Sep')}';`);
  fs.writeFileSync(page, s);
}
// the ranking, worked out with the page's own rules
const code = cut('const UPDATED', '// =====================') + cut('const SEASON_OVER', 'const ranked=') + ';return PLAYERS.map(p=>({...p,km:miles(p)}));';
const now = new Function(code)().filter(p => (p.event || 0) + (p.down || 0) > 0).sort((a, b) => b.km - a.km || ((b.event || 0) + (b.down || 0)) - ((a.event || 0) + (a.down || 0)))
  .map(p => ({ n: p.name, km: p.km, s: p.set || 0, h: p.hit || 0, e: (p.event || 0) + (p.down || 0), a: p.first || 0, b: p.second || 0, c: p.third || 0, w: (W[p.name] || [0, 0])[0], x: (W[p.name] || [0, 0])[1] }));
if (out) fs.writeFileSync(out, JSON.stringify({ at: Date.now(), rows: now }));
const wait = claims.filter(({ id, data: c }) => !(answers.get(id)?.at >= c.at) && Date.now() < c.at + 864e5).map(({ data: c }) => `${String(c.rider).slice(0, 30)} (${Math.ceil((c.at + 864e5 - Date.now()) / 36e5)} h left)`);
console.log(changed ? 'CHANGED ' + line : 'NO CHANGE'); console.log('WAITING ' + (wait.join(', ') || 'none'));
