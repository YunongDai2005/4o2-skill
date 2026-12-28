import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { available } from '../scripts/version.mjs';
import { repository } from '../scripts/pack-cli.mjs';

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

test('pack-cli verifies the checkout and installs both commands and the typed SDK offline', t => {
  const dir = mkdtempSync(join(tmpdir(), '4o2-install-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const repo = repository();
  const slug = new URL(repo.url).pathname.slice(1, -4);
  assert.match(slug, /^[\w-]+\/4o2-skill$/);
  const pack = identity => execFileSync(process.execPath, ['scripts/pack-cli.mjs', dir], {
    encoding: 'utf8', stdio: 'pipe', env: { ...process.env, GITHUB_REPOSITORY: identity }
  }).trim();
  assert.throws(() => pack('different-' + slug), /Check the 4o2-skill release repository/);
  const archive = pack(slug);
  assert.equal(archive, join(dir, 'create-4o2-2.0.5.tgz'));
  const manifest = JSON.parse(execFileSync('tar', ['-xOf', archive, 'package/package.json']));
  const source = JSON.parse(readFileSync('packages/4o2-cli/package.json'));
  assert.deepEqual(manifest, { ...source, repository: repo });
  assert.equal(repo.directory, 'packages/4o2-cli');
  assert.equal(manifest.name, 'create-4o2');
  assert.equal(manifest.version, '2.0.5');
  assert.equal(manifest.version, JSON.parse(readFileSync('tools/release.json')).version);
  assert.equal(manifest.version, JSON.parse(readFileSync('package.json')).version);
  assert.deepEqual(manifest.exports['./sdk'], { types: './sdk/4o2.d.mts', import: './sdk/4o2.mjs' });
  assert.deepEqual(execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n').sort(),
    ['package/LICENSE', 'package/README.md', 'package/bin/4o2.mjs', 'package/bin/local.mjs', 'package/package.json',
      'package/sdk/4o2.d.mts', 'package/sdk/4o2.mjs']);
  const cwd = join(dir, 'new project');
  mkdirSync(cwd);
  const opts = { cwd, encoding: 'utf8', env: { ...process.env, npm_config_cache: join(dir, 'empty-cache') } };
  execFileSync('npm', ['install', '--offline', '--prefix', cwd, '--no-audit', '--no-fund', '--ignore-scripts', archive], opts);
  const run = (name, ...args) => execFileSync(join(cwd, 'node_modules/.bin', name), args, { ...opts, stdio: 'pipe' });
  assert.equal(run('4o2', '--version').trim(), manifest.version);
  for (const file of ['sdk/4o2.mjs', 'sdk/4o2.d.mts']) {
    assert.deepEqual(readFileSync(join(cwd, 'node_modules/create-4o2', file)), readFileSync(file));
  }
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict'
    import { nodeLocal, engineGate, mountV2, pipeLocal, askLocal } from 'create-4o2/local'
    import { ask } from 'create-4o2/sdk'
    assert.deepEqual(ask.defaults, { tier: 2048, mode: "", style: "", cache: false })
  `], opts);
  run('create-4o2', 'studio');
  run('4o2', 'eject');
  assert.doesNotMatch(readFileSync(join(cwd,'service.mjs'),'utf8'), /GEMINI_API_KEY|@google/);
  assert.match(readFileSync(join(cwd,'worker.mjs'),'utf8'), /invoke\/text/);
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict'
    import worker from './worker.mjs'
    assert.equal(typeof worker.fetch, 'function')
    const response = await worker.fetch(new Request('https://gateway.example/v2/invoke/text'), {})
    assert.equal(response.status, 405)
  `], opts);
  run('create-4o2', 'init', 'note.html');
  assert.throws(() => run('4o2', 'init', 'note.html'));
  assert.deepEqual(readFileSync(join(cwd, 'note.html')), readFileSync('tools/starter.html'));
});
