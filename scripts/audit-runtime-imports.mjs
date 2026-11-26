/** Inspect static runtime imports after TypeScript removes type-only references. */
import ts from 'typescript';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';

const root = process.cwd();
const output = process.argv[2] ?? '/tmp/runtime-imports.json';
const files = [];
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (path.endsWith('.ts') && !path.endsWith('.d.ts')) files.push(path);
  }
}
walk(resolve(root, 'src/sim'));
walk(resolve(root, 'src/ai'));
const graph = new Map();
for (let index = 0; index < files.length; index++) {
  const file = files[index];
  if (graph.has(file)) continue;
  const emitted = ts.transpileModule(readFileSync(file, 'utf8'), {
    fileName: file, compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext },
  }).outputText;
  const source = ts.createSourceFile(file + '.js', emitted, ts.ScriptTarget.ES2020, false, ts.ScriptKind.JS);
  const targets = [];
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
    const specifier = statement.moduleSpecifier;
    if (!specifier || !ts.isStringLiteral(specifier) || !specifier.text.startsWith('.')) continue;
    const base = resolve(dirname(file), specifier.text);
    const target = [base, base + '.ts', resolve(base, 'index.ts')].find(path =>
      path.endsWith('.ts') && existsSync(path));
    if (!target || targets.includes(target)) continue;
    targets.push(target);
    files.push(target);
  }
  graph.set(file, targets.sort());
}

let next = 0;
const indices = new Map(), lows = new Map(), stack = [], active = new Set(), components = [];
function visit(file) {
  indices.set(file, next); lows.set(file, next++); stack.push(file); active.add(file);
  for (const target of graph.get(file)) {
    if (!indices.has(target)) { visit(target); lows.set(file, Math.min(lows.get(file), lows.get(target))); }
    else if (active.has(target)) lows.set(file, Math.min(lows.get(file), indices.get(target)));
  }
  if (lows.get(file) !== indices.get(file)) return;
  const component = [];
  let found;
  do { found = stack.pop(); active.delete(found); component.push(found); } while (found !== file);
  components.push(component.sort());
}
for (const file of [...graph.keys()].sort()) if (!indices.has(file)) visit(file);
const name = file => relative(root, file);
const cycles = components.filter(rows => rows.length > 1 || graph.get(rows[0]).includes(rows[0]));
const report = {
  modules: graph.size,
  edges: [...graph.values()].reduce((sum, targets) => sum + targets.length, 0),
  cycles: cycles.sort((a, b) => b.length - a.length).map(rows => rows.map(name)),
  imports: Object.fromEntries([...graph].sort(([a], [b]) => a.localeCompare(b)).map(([file, targets]) => [name(file), targets.map(name)])),
};
writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ modules: report.modules, edges: report.edges, cycleSizes: report.cycles.map(rows => rows.length), output }));
