import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { available } from '../scripts/version.mjs';
import { pack, repository } from '../scripts/pack-cli.mjs';

test('registry absence is distinct from registry errors', async () => {
  const run = (status, data) => available('pkg', '2', async () => Response.json(data || {}, { status }), 'sha512-match');
  assert.equal(await run(404, 'version not found: 2'), true);
  await assert.rejects(run(404));
  await assert.rejects(run(404, 'version not found: 1'));
  const existing = { name:'pkg', version:'2' };
  await assert.rejects(run(200, existing));
  await assert.rejects(run(200, {...existing,dist:{integrity:'sha512-changed'}}));
  assert.equal(await run(200, {...existing,dist:{integrity:'sha512-match'}}),false);
  for (const code of [200, 401, 429, 503]) await assert.rejects(run(code));
  await assert.rejects(available('pkg', '2', () => Promise.reject(Error('offline'))));
  assert.throws(() => repository('other/another-repo'));
});

test('release tarball supplies npm provenance and installs both commands in an empty project', t => {
  const dir = mkdtempSync(join(tmpdir(), '4o2-install-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const repo = repository();
  const slug = new URL(repo.url).pathname.slice(1, -4);
  assert.match(slug, /^[\w-]+\/4o2-skill$/);
  assert.throws(() => pack(dir, 'different-' + slug));
  const archive = pack(dir, slug);
  const manifest = JSON.parse(execFileSync('tar', ['-xOf', archive, 'package/package.json']));
  assert.deepEqual(manifest.repository, repo);
  assert.equal(repo.directory, 'packages/4o2-cli');
  assert.equal(manifest.version, '2.0.3');
  assert.equal(manifest.version, JSON.parse(readFileSync('tools/release.json')).version);
  assert.equal(manifest.version, JSON.parse(readFileSync('package.json')).version);
  for (const file of ['README.md', 'SKILL.md']) {
    const doc = readFileSync(file, 'utf8');
    assert.ok(doc.includes('npx create-4o2@' + manifest.version + ' ask '), file);
  }
  assert.ok(readFileSync('SKILL.md', 'utf8').includes('4o2-drive 2.0.0 from source (v2.0.0)'));
  assert.deepEqual(execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n').sort(),
    ['package/LICENSE', 'package/README.md', 'package/bin/4o2.mjs', 'package/bin/local.mjs', 'package/package.json']);
  const cwd = join(dir, 'new project');
  mkdirSync(cwd);
  const opts = { cwd, encoding: 'utf8', env: { ...process.env, npm_config_cache: join(dir, 'empty-cache') } };
  execFileSync('npm', ['install', '--offline', '--prefix', cwd, '--no-audit', '--no-fund', '--ignore-scripts', archive], opts);
  const run = (name, ...args) => execFileSync(join(cwd, 'node_modules/.bin', name), args, { ...opts, stdio: 'pipe' });
  assert.equal(run('4o2', '--version').trim(), manifest.version);
  execFileSync(process.execPath, ['--input-type=module', '-e',
    "import { nodeLocal, engineGate, mountV2, pipeLocal, askLocal } from 'create-4o2/local'"], opts);
  run('create-4o2', 'studio');
  run('4o2', 'eject');
  assert.doesNotMatch(readFileSync(join(cwd,'service.mjs'),'utf8'), /GEMINI_API_KEY|@google/);
  assert.match(readFileSync(join(cwd,'worker.mjs'),'utf8'), /invoke\/text/);
  run('create-4o2', 'init', 'note.html');
  assert.throws(() => run('4o2', 'init', 'note.html'));
  assert.deepEqual(readFileSync(join(cwd, 'note.html')), readFileSync('tools/starter.html'));
});
