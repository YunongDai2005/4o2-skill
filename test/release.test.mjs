import { createHash } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFile, execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { promisify } from 'node:util';
import { Script } from 'node:vm';
import { ask } from '../sdk/4o2.mjs';
import { invoke } from '../sdk/bytes.mjs';
import { drive, hybrid } from '../sdk/drive.mjs';

const read = file => readFileSync(file, 'utf8');
test('release entry points, examples and copy stay on V2', () => {
  assert.equal(read('tools/setup.mjs'), read('packages/4o2-cli/bin/4o2.mjs'));
  assert.equal(read('SKILL.md'), read('skills/4o2-connect/SKILL.md'));
  for (const dir of ['examples', 'sdk', 'tools', 'packages', 'skills']) {
    for (const file of readdirSync(dir, { recursive: true })) {
      if (!/\.(html|md|json|js|mjs|gd|jslib)$/.test(file)) continue;
      const s = read(dir + '/' + file);
      // The Node-only adapter speaks the engine's native OpenAI dialect.
      const checked = file.endsWith('local.mjs') ? s.replaceAll('/v1/models', '')
        .replaceAll('/v1/chat/completions', '').replaceAll('/v1$/', '') : s;
      assert.doesNotMatch(checked, /\/v1\b|taskId|\.connect\(|4o2drive1_|不是|并非/i, file);
      for (const [, script] of s.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
        if (file.endsWith('.html')) new Script(script);
      }
    }
  }
  const file = 'dist/midnight-ferry.zip';
  const hash = createHash('sha256').update(readFileSync(file)).digest('hex');
  assert.equal(read(file + '.sha256'), hash + '  midnight-ferry.zip\n');
  assert.equal(execFileSync('unzip', ['-Z1', file], { encoding: 'utf8' }), 'index.html\n');
  assert.ok(read('examples/itchio-html5-npc-dialogue/index.html').includes(read('LICENSE')));
  assert.ok(readFileSync('examples/itchio-html5-npc-dialogue/index.html').equals(
    execFileSync('unzip', ['-p', 'dist/midnight-ferry.zip', 'index.html'])));
});
test('first call, bytes and local-only fallback with a real loopback listener', async t => {
  const calls = [];
  const server = createServer(async (req, res) => {
    const parts = [];
    for await (const chunk of req) parts.push(chunk);
    const body = Buffer.concat(parts);
    calls.push([req.url, req.headers.authorization]);
    if (req.url === '/v2/invoke/bytes') return res.end(body);
    if (req.url !== '/v2/invoke/text' || JSON.parse(body)[1] !== 'note') return res.writeHead(400).end();
    res.setHeader('Content-Type', 'text/event-stream');
    res.write('data: {"choices":[{"delta":{"content":"Title"}}]}\n\n');
    res.end('data: [DONE]\n\n');
  }).listen(0, '127.0.0.1');
  t.after(() => { server.close(); server.closeAllConnections(); });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  assert.equal((await ask('title', 'note', { base })).outputText, 'Title');
  const body = Uint8Array.of(255, 0, 3);
  const bytes = await invoke('bytes', body, { base });
  assert.deepEqual(new Uint8Array(await bytes.arrayBuffer()), body);
  const token = 'drv_tok_' + 'x'.repeat(43);
  const send = drive({ protocol: '4o2-drive.v2', httpLoopbackUrl: base, token });
  assert.equal((await hybrid(send, 'title', 'note', { base })).source, 'drive');
  assert.equal(calls.at(-1)[1], 'Bearer ' + token);
  await assert.rejects(hybrid(async () => { throw Error('offline'); }, 'title', 'note', { base }));
  assert.equal(calls.length, 3);
  const { stdout } = await promisify(execFile)(process.execPath, ['tools/setup.mjs', 'ask', 'title', 'note'],
    { env: { PATH: process.env.PATH, FOURO2_BASE: base } });
  assert.equal(stdout, 'Title\n');
  assert.deepEqual(calls.at(-1), ['/v2/invoke/text', undefined]);
});

test('the Unity bridge and export shell return one reviewed line or a local fallback', async () => {
  const library = {}, calls = [];
  const shell = read('examples/game-engines/README.md').match(/<script>([\s\S]*?)<\/script>/)[1];
  const glue = read('examples/game-engines/unity_webgl_4o2.jslib');
  const result = await new Script(shell + '\n' + glue + '\nrun4O2').runInNewContext({
    AbortSignal, window: library, LibraryManager: { library }, mergeInto: Object.assign,
    UTF8ToString: v => v, SendMessage: (target, method, json) => calls.push([target, method, JSON.parse(json)]),
    O4O2: { ask: async (_, cue) => ({ outputText: cue }) }
  });
  library.O4O2_Run('Scene', 'unpaired');
  assert.deepEqual(calls.shift(), ['Scene', 'On4O2Result', { ok: false }]);
  library.run4O2 = result;
  for (const [cue, expected] of [['moon', { ok: true, line: 'moon' }], ['x'.repeat(121), { ok: false }]]) {
    library.O4O2_Run('Scene', cue);
    await new Promise(done => setImmediate(done));
    assert.deepEqual(calls.shift(), ['Scene', 'On4O2Result', expected]);
  }
  assert.equal(calls.length, 0);
});

test('sketch checks live drawing fields and handles an invalid or offline reply', async () => {
  const parameters = { palette: 'moss', foldSymmetry: 8, waveCadence: 3, strokeWeight: 1, driftSpeed: 1, title: 'Paper Over The Tide' };
  const navigator = { onLine: true }, calls = [];
  const bridge = new Script(read('examples/openprocessing-tide-origami/sketch.js') + `
    canvas={elt:{setAttribute(){}}};
    async (index)=>{await choose(index);return {artwork,status}}
  `).runInNewContext({
    document: {}, navigator, AbortSignal, O4O2: {
      ask: async (task, input) => {
        calls.push(JSON.parse(input));
        return { outputText: JSON.stringify(parameters) };
      }
    }
  });
  assert.equal((await bridge(1)).artwork.title, parameters.title);
  assert.deepEqual(calls[0], { current: 'moss', fold: 'origami' });
  parameters.foldSymmetry = 13;
  assert.match((await bridge(2)).status, /Local study/);
  navigator.onLine = false;
  assert.match((await bridge(3)).status, /Offline/);
  assert.equal(calls.length, 2);
});

test('optional imports run separately from the text client', async () => {
  const { guest } = await import('../sdk/zerosum.mjs');
  const { compile } = await import('../sdk/prefix.mjs');
  const { executor, initial, residual, size } = await import('../sdk/q1.mjs');
  for (const name of ['zerosum', 'prefix', 'q1'])
    assert.ok(read('SKILL.md').includes('https://4o2.org/' + name + '.mjs'));
  const local = guest([Uint8Array.of(0), Uint8Array.of(255)]);
  assert.deepEqual(await local.run(Uint8Array.of(231)), { source: 'local', output: Uint8Array.of(1) });
  const plan = compile({ quantum: 1, span: 3, minimum: 0, lag: 1, ahead: 0, loss: 3, bands: [[6, 1, 0]] });
  assert.equal(plan.required, 2);
  assert.equal(plan.amount(6, true), 6);
  assert.equal(size(17), 4);
  for (const fn of [executor, initial, residual]) assert.equal(typeof fn, 'function');
});
