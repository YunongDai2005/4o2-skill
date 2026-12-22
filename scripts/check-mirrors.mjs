import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const pub = 'workers/edge-app/public/';
function companion() {
  if (process.env.FOURO2_ROOT) return resolve(process.env.FOURO2_ROOT);
  const branch = execFileSync('git', ['branch', '--show-current'], { cwd: root, encoding: 'utf8' }).trim();
  for (const path of [resolve(root, '../4o2'), resolve(root, '../../4o2')]) {
    if (!existsSync(join(path, '.git'))) continue;
    const trees = execFileSync('git', ['worktree', 'list', '--porcelain'], { cwd: path, encoding: 'utf8' });
    const match = trees.split('\n\n').find(t => t.split('\n').includes('branch refs/heads/' + branch));
    if (match) return match.split('\n')[0].slice(9);
  }
  throw Error('Pass the path to the matching 4o2 checkout as the first argument.');
}
export function mirrorDifferences(main = companion()) {
  const mismatches = [];
  const compare = (local, remote = local) => {
    if (!existsSync(join(root, local)) || !existsSync(join(main, remote)) ||
      !readFileSync(join(root, local)).equals(readFileSync(join(main, remote)))) mismatches.push(local);
  };
  for (const doc of ['SKILL.md', 'skills/4o2-connect/SKILL.md']) compare(doc, pub + '.well-known/skills/4o2-connect/SKILL.md');
  const skill = readFileSync(join(root, 'SKILL.md'), 'utf8');
  const { skills: [entry] } = JSON.parse(readFileSync(join(main, pub, '.well-known/skills/index.json'), 'utf8'));
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  if (!skill.includes('name: ' + entry.name + '\ndescription: ' + entry.description + '\n') ||
      !skill.includes('npx create-4o2@' + version + ' ask ')) mismatches.push('skill metadata');
  const link = 'https://parts.4o2.org/v2/';
  for (const path of ['README.md', 'SKILL.md'])
    if (!readFileSync(join(root, path), 'utf8').includes(link)) mismatches.push(path + ' discovery');
  compare('favicon.ico', pub + 'favicon.ico');
  compare('tools/local.mjs', pub + 'tools/local.mjs');
  compare('sdk/local.mjs', pub + 'tools/local.mjs');
  compare('tools/setup.mjs', pub + 'tools/setup.mjs');
  compare('tools/release.json', pub + 'tools/release.json');
  compare('tools/title.task.json', pub + 'tools/title.task.json');
  compare('tools/starter.html', pub + 'tools/starter.html');
  // Stale generated copies in either tree are release errors, even if equal.
  for (const path of ['dist/midnight-ferry.zip', 'dist/midnight-ferry.zip.sha256'])
    if (existsSync(join(root, path)) || existsSync(join(main, path))) mismatches.push(path);
  if (existsSync(join(root, 'examples/itchio-html5-npc-dialogue/index.html')) ||
      existsSync(join(main, pub, 'games/midnight-ferry/index.html'))) mismatches.push('retired game');
  for (const file of ['4o2.js', '4o2.mjs', 'bytes.mjs', 'drive.mjs', 'link.mjs', 'zerosum.mjs', 'prefix.mjs', 'q1.mjs']) compare('sdk/' + file, pub + file);
  for (const [example, asset] of Object.entries({
    '00-five-line-quickstart.html': 'notes.html', 'github-pages-text-classifier/index.html': 'feedback.html',
    'local-first-delegation/index.html': 'takes.html'
  })) compare('examples/' + example, (['notes.html','feedback.html'].includes(asset) ? 'dist/' : pub) + asset);
  const cli = 'packages/4o2-cli';
  const files = path => readdirSync(join(path, cli), { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile()).map(e => join(e.parentPath, e.name).slice(join(path, cli).length + 1));
  for (const file of new Set([...files(root), ...files(main)])) compare(join(cli, file));
  return mismatches;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const failures = mirrorDifferences(process.argv[2] && resolve(process.argv[2]));
  if (failures.length) throw Error('Release mirrors differ\n' + failures.join('\n'));
  console.log('Skill, icon, starter, setup, SDK, CLI and examples match byte for byte.');
}
