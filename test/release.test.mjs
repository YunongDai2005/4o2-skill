import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { promisify } from 'node:util';
import { Script } from 'node:vm';
import { game } from '../examples/game-engines/bridge.mjs';
import { ask } from '../sdk/4o2.mjs';
import { invoke } from '../sdk/bytes.mjs';
import { drive, hybrid } from '../sdk/drive.mjs';

const read = file => readFileSync(file, 'utf8');
test('v2.0.5 release hashes cover the SDK, tools and agent skill', () => {
  const { version, sha256 } = JSON.parse(read('tools/release.json'));
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(version, '2.0.5');
  assert.ok(read('README.md').includes(`create-4o2@${version}`));
  for (const manifest of [lock, lock.packages[''], JSON.parse(read('package.json')), JSON.parse(read('packages/4o2-cli/package.json'))])
    assert.equal(manifest.version, version);
  for (const file of ['4o2.mjs', '4o2.d.mts', 'LICENSE.txt', 'player.mjs']) assert.ok(sha256[file], file);
  for (const [asset, digest] of Object.entries(sha256)) {
    const file = asset.startsWith('.well-known/') ? 'SKILL.md' : asset.startsWith('tools/') ? asset : 'sdk/' + asset;
    assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), digest, file);
  }
  for (const file of ['sdk/4o2.mjs', 'sdk/4o2.d.mts'])
    assert.deepEqual(readFileSync('packages/4o2-cli/' + file), readFileSync(file));
  for (const file of ['sdk/local.mjs', 'packages/4o2-cli/bin/local.mjs'])
    assert.deepEqual(readFileSync(file), readFileSync('tools/local.mjs'));
  assert.deepEqual(ask.defaults, { tier: 2048, mode: '', style: '', cache: false });
});

test('primary snippets use Standard and document Restricted separately', () => {
  for (const file of ['README.md', 'SKILL.md', 'packages/4o2-cli/README.md']) {
    const doc = read(file);
    const js = doc.match(/```js\n([\s\S]*?)```/)[1];
    assert.match(js, /ask\(/);
    assert.doesNotMatch(js, /\bmode\s*:/);
    if (file !== 'packages/4o2-cli/README.md') {
      const http = doc.match(/```http\n([\s\S]*?)```/)[1];
      assert.match(http, /^POST https:\/\/4o2\.org\/v2\/invoke\/text/);
      assert.doesNotMatch(http, /X-4O2-Mode/i);
    }
    assert.ok(doc.includes('Standard (18+)'));
    assert.ok(doc.includes('{ mode: "restricted" }'));
    assert.ok(doc.includes('X-4O2-Mode: restricted'));
  }
});

test('public guidance covers embedding, HTTP and Restricted calls', () => {
  const context = JSON.parse(read('context7.json'));
  for (const doc of [read('README.md'), read('SKILL.md'), [context.description, ...context.rules].join(' ')]) {
    for (const item of ['create-4o2/sdk', '4o2.d.mts', 'POST https://4o2.org/v2/invoke/text',
      'mode: "restricted"', 'X-4O2-Mode: restricted', 'guardian consent', 'https://4o2.org/terms'])
      assert.ok(doc.includes(item), item);
  }
});

test('optional gateway guidance uses the same SDK on Node and Workers', () => {
  const context = JSON.parse(read('context7.json'));
  for (const doc of [read('README.md'), read('packages/4o2-cli/README.md'), context.rules.join(' ')]) {
    for (const item of ['4o2 eject', 'worker.mjs', 'Node', 'Docker', 'Cloudflare Workers', 'ask(task, input, { base })'])
      assert.ok(doc.includes(item), item);
  }
});

test('release entry points, examples and copy stay on V2', () => {
  assert.equal(read('tools/setup.mjs'), read('packages/4o2-cli/bin/4o2.mjs'));
  assert.equal(read('SKILL.md'), read('skills/4o2-connect/SKILL.md'));
  for (const dir of ['examples', 'sdk', 'tools', 'packages', 'skills']) {
    for (const file of readdirSync(dir, { recursive: true })) {
      if (!/\.(html|md|json|js|mjs|mts|gd|jslib)$/.test(file)) continue;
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
  for (const file of ['dist/midnight-ferry.zip', 'dist/midnight-ferry.zip.sha256',
    'examples/itchio-html5-npc-dialogue/index.html']) assert.ok(!existsSync(file), file);
});
test('first call, bytes and local-only fallback with a real loopback listener', async t => {
  const calls = [];
  const server = createServer(async (req, res) => {
    const parts = [];
    for await (const chunk of req) parts.push(chunk);
    const body = Buffer.concat(parts);
    calls.push([req.url, req.headers.authorization, req.headers['x-4o2-mode']]);
    if (req.url === '/v2/invoke/bytes') return res.end(body);
    if (req.url !== '/v2/invoke/text' || body.toString() !== '["title","note"]') return res.writeHead(400).end();
    res.setHeader('Content-Type', 'text/event-stream');
    res.write('data: {"choices":[{"delta":{"content":"Title"}}]}\n\n');
    res.end('data: [DONE]\n\n');
  }).listen(0, '127.0.0.1');
  t.after(() => { server.close(); server.closeAllConnections(); });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  assert.equal((await ask('title', 'note', { base })).outputText, 'Title');
  assert.deepEqual(calls.at(-1), ['/v2/invoke/text', undefined, undefined]);
  assert.equal((await ask('title', 'note', { base, mode: 'restricted' })).outputText, 'Title');
  assert.deepEqual(calls.at(-1), ['/v2/invoke/text', undefined, 'restricted']);
  const body = Uint8Array.of(255, 0, 3);
  const bytes = await invoke('bytes', body, { base });
  assert.deepEqual(new Uint8Array(await bytes.arrayBuffer()), body);
  const token = 'drv_tok_' + 'x'.repeat(43);
  const send = drive({ protocol: '4o2-drive.v2', httpLoopbackUrl: base, token });
  assert.equal((await hybrid(send, 'title', 'note', { base })).source, 'drive');
  assert.equal(calls.at(-1)[1], 'Bearer ' + token);
  await assert.rejects(hybrid(async () => { throw Error('offline'); }, 'title', 'note', { base }));
  assert.equal(calls.length, 4);
  const { stdout } = await promisify(execFile)(process.execPath, ['tools/setup.mjs', 'ask', 'title', 'note'],
    { env: { PATH: process.env.PATH, FOURO2_BASE: base, FOURO2_MODE: 'restricted' } });
  assert.equal(stdout, 'Title\n');
  assert.deepEqual(calls.at(-1), ['/v2/invoke/text', undefined, 'restricted']);
});

test('partial text never becomes a completed SDK reply', async () => {
  const preview = 'data: {"choices":[{"delta":{"content":"Partial"}}]}\n\n';
  const done = 'data: [DONE]\n\n';
  for (const end of ['', 'data: {"choices":[{"finish_reason":"length"}]}\n\n' + done,
    'data: {"error":"refused"}\n\n' + done]) {
    const send = async () => new Response(preview + end, { headers: { 'Content-Type': 'text/event-stream' } });
    await assert.rejects(ask('title', 'note', { send }));
  }
});

test('the Unity bridge and export shell return one reviewed line or a local fallback', async () => {
  const library = {}, calls = [];
  const glue = read('examples/game-engines/unity_webgl_4o2.jslib');
  new Script(glue).runInNewContext({
    window: library, LibraryManager: { library }, mergeInto: Object.assign,
    UTF8ToString: v => v, SendMessage: (target, method, json) => calls.push([target, method, JSON.parse(json)])
  });
  library.O4O2_Run('Scene', 'unpaired');
  assert.deepEqual(calls.shift(), ['Scene', 'On4O2Result', { ok: false }]);
  const requests = [];
  const ask = async (task, cue, options) => {
    requests.push(options);
    if (cue === 'busy') throw Object.assign(Error(), { status: 429 });
    return { outputText: cue };
  };
  library.run4O2 = game(ask);
  for (const [cue, expected] of [['moon', { ok: true, line: 'moon' }], ['x'.repeat(121), { ok: false }],
    ['busy', { ok: false }], [' ', { ok: false }]]) {
    library.O4O2_Run('Scene', cue);
    await new Promise(done => setImmediate(done));
    assert.deepEqual(calls.shift(), ['Scene', 'On4O2Result', expected]);
  }
  assert.equal(requests.length, 3);
  assert.ok(requests.every(options => !Object.hasOwn(options, 'mode') && options.signal instanceof AbortSignal));
  await game(ask, { mode: 'restricted' })('moon', json => assert.equal(JSON.parse(json).ok, true));
  assert.equal(requests.at(-1).mode, 'restricted');
  assert.ok(requests.at(-1).signal instanceof AbortSignal);
  assert.throws(() => game(ask, { mode: 'unknown' }), TypeError);
  assert.equal(calls.length, 0);
});

test('sketch keeps edits local and ignores invalid, stale and offline variations', async () => {
  const parameters = { palette: 'moss', foldSymmetry: 8, waveCadence: 3, strokeWeight: 1, driftSpeed: 1, title: 'Paper Over The Tide' };
  const navigator = { onLine: true }, calls = [];
  const sketch = new Script(read('examples/openprocessing-tide-origami/sketch.js') + `
    canvas={elt:{setAttribute(){}}};
    ({ choose, requestVariation, state: () => ({artwork, status}) })
  `).runInNewContext({ document: {}, navigator, AbortController, AbortSignal });
  const ask = async (task, input, options) => {
    calls.push({ input: JSON.parse(input), ...options });
    return { outputText: JSON.stringify(parameters) };
  };
  sketch.choose(1);
  assert.equal(calls.length, 0);
  await sketch.requestVariation(ask);
  assert.equal(sketch.state().artwork.title, parameters.title);
  assert.deepEqual(calls[0].input, { current: 'moss', fold: 'origami' });
  assert.equal(Object.hasOwn(calls[0], 'mode'), false);
  await assert.rejects(sketch.requestVariation(ask, { mode: 'unknown' }), /Invalid sketch mode/);
  const pending = sketch.requestVariation(ask, { mode: 'restricted' });
  assert.equal(calls[1].mode, 'restricted');
  sketch.choose(2);
  await pending;
  assert.ok(calls[1].signal.aborted);
  assert.equal(sketch.state().artwork.palette, 'ember');
  parameters.foldSymmetry = 13;
  await sketch.requestVariation(ask);
  assert.match(sketch.state().status, /Local study/);
  navigator.onLine = false;
  await sketch.requestVariation(ask);
  assert.match(sketch.state().status, /Offline/);
  navigator.onLine = true;
  await sketch.requestVariation(async () => { throw Object.assign(Error(), { status: 429 }); });
  await sketch.requestVariation(ask);
  assert.match(sketch.state().status, /Request declined/);
  assert.equal(calls.length, 3);
});

test('optional imports run separately from the text client', async () => {
  const { guest } = await import('../sdk/zerosum.mjs');
  const { compile } = await import('../sdk/prefix.mjs');
  const { executor, initial, residual, size } = await import('../sdk/q1.mjs');
  const { askPlayer } = await import('../sdk/player.mjs');
  assert.equal(typeof askPlayer, 'function');
  const local = guest([Uint8Array.of(0), Uint8Array.of(255)]);
  assert.deepEqual(await local.run(Uint8Array.of(231)), { source: 'local', output: Uint8Array.of(1) });
  const plan = compile({ quantum: 1, span: 3, minimum: 0, lag: 1, ahead: 0, loss: 3, bands: [[6, 1, 0]] });
  assert.equal(plan.required, 2);
  assert.equal(plan.amount(6, true), 6);
  assert.equal(size(17), 4);
  for (const fn of [executor, initial, residual]) assert.equal(typeof fn, 'function');
});
