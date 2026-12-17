// Only the npm tarball needs the public repository coordinate for provenance.
// Keep this machine metadata out of product copy and the mirrored sources.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const directory = 'packages/4o2-cli';
export function repository(slug) {
  // Require the checkout and CI identity to agree. Trusted publishing
  // independently binds the package to its authorized repository/workflow.
  const remote = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8' }).trim();
  const checkout = remote.match(/^(?:https:\/\/github[.]com\/|git@github[.]com:|ssh:\/\/git@github[.]com\/)([\w-]+\/4o2-skill)(?:[.]git)?$/)?.[1];
  if (!checkout || (slug && slug !== checkout)) throw Error('Check the 4o2-skill release repository.');
  return { type: 'git', url: 'git+https://github.com/' + checkout + '.git', directory };
}

export function pack(out, slug) {
  const repo = repository(slug);
  const dir = mkdtempSync(join(tmpdir(), '4o2-pack-'));
  try {
    const file = join(dir, 'package.json');
    cpSync(join(root, directory), dir, { recursive: true });
    const manifest = JSON.parse(readFileSync(file, 'utf8'));
    writeFileSync(file, JSON.stringify({ ...manifest, repository: repo }, null, 2) + '\n');
    const parsed = JSON.parse(execFileSync('npm', ['pack', '--offline', '--ignore-scripts', '--json',
      '--pack-destination', resolve(out)], { cwd: dir, encoding: 'utf8' }));
    const item = Array.isArray(parsed) ? parsed[0] : parsed;
    return resolve(out, item.filename);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  console.log(pack(process.argv[2] ?? '.', process.env.GITHUB_REPOSITORY));
