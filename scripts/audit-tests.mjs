/** List test coverage and retired data references without running the game. */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();
const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index < 0 ? undefined : args[index + 1];
};
const out = option('--out');
if (!out) throw new Error('Use --out <directory>, with optional --core-report and --all-report Vitest JSON files.');

function files(directory, suffix) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const name = path.join(directory, entry.name);
    return entry.isDirectory() ? files(name, suffix) : name.endsWith(suffix) ? [name] : [];
  }).sort();
}

const groups = [
  ['Bots', 'Decisions, card values, research, production, combat tactics, worker plans, cached planning, spectator parity and reproducible games.'],
  ['Map generation', 'Terrain, rivers, starts, resources, fairness and map determinism across seeds and sizes.'],
  ['Rendering', 'Geometry, models, materials, instancing, fog, selection, animation, overlays and render-resource cleanup.'],
  ['Interface', 'Screens, input, commands, tooltips, displayed totals, accessibility contracts, worker messages and local saves.'],
  ['Economy', 'City and tile yields, citizens, growth, production, purchases, trade, maintenance and cached calculations.'],
  ['Cards and decks', 'Orders, Doctrines, chairs, drafts, rerolls, commissions, amplifiers and deck-specific rules.'],
  ['Movement and combat', 'Movement costs, paths, visibility, battles, city captures, barbarians and diplomacy.'],
  ['Progression', 'Research, religion, leaders, Great People, wonders, wagers, beads, ages and victory.'],
  ['State and replay', 'Commands, rejected mutations, state construction, simultaneous turns, configuration and replay.'],
  ['Architecture and data', 'Import cycles, effect coverage, single-writer rules, schema consistency and documentation matching data.'],
  ['Stress and scaling', 'Large boards, long sequences, performance limits and memory/resource bounds.'],
];

function bucket(file) {
  const name = path.basename(file);
  if (file.startsWith('test/stress/')) return 'Stress and scaling';
  if (/(DocSync|Contracts?|Register|Sources?|Verbs|Architecture|ModuleCycles|moduleCycles|benches|verbs)/.test(name)) return 'Architecture and data';
  if (file.startsWith('test/mapgen/')) return 'Map generation';
  if (file.startsWith('test/render/')) return 'Rendering';
  if (file.startsWith('test/ui/')) return 'Interface';
  if (/^(ai|bot)/i.test(name)) return 'Bots';
  if (file.includes('/decks/') || /statecraft|order|doctrine|council|commission|charter|amplifier|draft|reroll|slot|boon|seat/i.test(name)) return 'Cards and decks';
  if (/yield|empire|citizen|city|cities|growth|production|purchase|trade|route|road|building|improvement|pillage|resource|slate|reading|windfall|cache|treasury|meter|happiness|authority/i.test(name)) return 'Economy';
  if (/combat|attack|defen|siege|path|move|march|unit|barbarian|capture|visibility|arrival|diplomac|treat|war|zoc|waterline/i.test(name)) return 'Movement and combat';
  if (/tech|research|religion|belief|faith|rite|prophet|apostle|renown|triumph|great|wonder|wager|bead|leader|legacy|legacies|pantheon|worldClock|endgame|victory|score|opus/i.test(name)) return 'Progression';
  return 'State and replay';
}

const measurements = new Map();
for (const flag of ['--all-report', '--core-report']) {
  const reportPath = option(flag);
  if (!reportPath) continue;
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  for (const result of report.testResults) {
    // Reports can come from another checkout of this repository.
    const match = result.name.match(/\/(test|src)\/.+\.test\.ts$/);
    if (!match) continue;
    measurements.set(match[0].slice(1), {
      cases: result.assertionResults.length,
      seconds: Math.round((result.endTime - result.startTime) / 100) / 10,
      failures: result.assertionResults.filter((entry) => entry.status === 'failed').length,
    });
  }
}

const retired = [];
function walkRows(value, file, keys = []) {
  if (!value || typeof value !== 'object') return;
  if (value.retired === true) retired.push({ file, path: keys.join('.'), id: keys.at(-1), name: value.name ?? null });
  for (const [key, child] of Object.entries(value)) walkRows(child, file, [...keys, key]);
}
const retiredManifest = option('--retired-manifest');
if (retiredManifest) retired.push(...JSON.parse(fs.readFileSync(retiredManifest, 'utf8')));
else for (const file of files('data', '.json')) walkRows(JSON.parse(fs.readFileSync(file, 'utf8')), file);
const retiredIds = new Set(retired.map((row) => row.id));
const references = new Map([...retiredIds].map((id) => [id, { src: new Set(), test: new Set() }]));
const tests = [];
for (const file of [...files('src', '.ts'), ...files('test', '.ts')]) {
  const source = fs.readFileSync(file, 'utf8');
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const ids = new Set();
  const titles = [];
  const visit = (node) => {
    if (ts.isStringLiteralLike(node) && retiredIds.has(node.text)) ids.add(node.text);
    if (ts.isCallExpression(node) && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
      const called = node.expression.getText(ast);
      if (/^(describe|it|test)(\.|$)/.test(called)) titles.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(ast);
  for (const id of ids) references.get(id)[file.startsWith('src/') ? 'src' : 'test'].add(file);
  if (file.endsWith('.test.ts')) tests.push({
    file, bucket: bucket(file), tier: file.endsWith('.slow.test.ts') || file.startsWith('test/stress/') ? 'slow' : 'core',
    measured: measurements.get(file) ?? null, retiredReferences: [...ids].sort(), titles,
  });
}
const content = retired.map((row) => ({ ...row, sourceFiles: [...references.get(row.id).src].sort(), testFiles: [...references.get(row.id).test].sort() }));
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'test-inventory.json'), JSON.stringify(tests, null, 2) + '\n');
fs.writeFileSync(path.join(out, 'retired-content-inventory.json'), JSON.stringify(content, null, 2) + '\n');
const report = [
  '# Test coverage inventory', '',
  'Each file has one primary bucket. A file can also cover rules in other buckets.',
  'Counts use the supplied Vitest reports where available. A moved or new file has no prior timing.',
  'Reported file intervals can omit setup hooks. Concurrent file times do not add up to suite wall time.', '',
  '| Bucket | Core files | Slow files | Reported cases | Main checks |', '|---|---:|---:|---:|---|',
];
for (const [name, description] of groups) {
  const rows = tests.filter((row) => row.bucket === name);
  report.push(`| ${name} | ${rows.filter((row) => row.tier === 'core').length} | ${rows.filter((row) => row.tier === 'slow').length} | ${rows.reduce((sum, row) => sum + (row.measured?.cases ?? 0), 0)} | ${description} |`);
}
report.push('', '## File list', '', 'Retired references are review candidates, not instructions to delete a test. A fixture can use an old row to test a current mechanic.', '', '| File | Bucket | Tier | Prior cases | Prior seconds | Retired IDs referenced |', '|---|---|---|---:|---:|---:|');
for (const row of tests) report.push(`| ${row.file} | ${row.bucket} | ${row.tier} | ${row.measured?.cases ?? '—'} | ${row.measured?.seconds ?? '—'} | ${row.retiredReferences.length} |`);
fs.writeFileSync(path.join(out, 'test-inventory.md'), report.join('\n') + '\n');
console.log(JSON.stringify({ tests: tests.length, retiredRows: retired.length, output: path.resolve(root, out) }));
