#!/usr/bin/env node
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { link, lstat, mkdir, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, delimiter, dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';

const args = process.argv.slice(2);
const commands = ['quickstart', 'doctor', 'eject', 'blackout-check', 'plan', 'preview', 'preview-status', 'preview-stop', 'setup', 'init', 'sync', 'fork', 'test', 'ship', 'status', 'retire', 'restore'];
const subcommand = commands.includes(args[0]) ? args.shift() : undefined;
let command = subcommand ?? 'setup';
const tty = process.stdin.isTTY && process.stdout.isTTY;
const string = { type: 'string' };
const flag = { type: 'boolean' };
const options = {
  name: string, url: string, callback: string, target: string, task: string, server: string, state: string, out: string,
  fork: flag, help: flag, 'no-localhost': flag, json: flag, yes: { ...flag, short: 'y' }, config: string, 'no-out': flag,
  input: string, 'input-file': string, expected: string, save: flag, 'disallow-localhost': flag,
  'runtime-origin': string, assurance: string, 'trust-mode': string,
  need: string, provides: string, 'has-local': flag, 'local-only': flag, 'allow-online': flag, outbound: string,
  minutes: string, calls: string, 'save-only': flag,
  where: string, call: string, service: flag, web: flag, 'public-keyless': flag, 'target-runtime': string, 'stream-profile': string,
  'base-url': string, 'no-smoke': flag, 'app-id': string, 'task-id': string,
  labels: string, shell: string, version: { ...flag, short: 'v' },
  ...(command === 'eject' && { origin: string, provider: string, force: flag }),
  ...(command === 'blackout-check' && { dir: string }),
};
let values;
let credential;
let shell;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const aliasPattern = /^[a-zA-Z0-9_-]{1,64}$/;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const validId = value => typeof value === 'string' && uuid.test(value);
const validMap = value => record(value) && Object.entries(value).every(([alias, id]) => aliasPattern.test(alias) && validId(id));
const configDir = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), '4o2');
const defaultTask = 'Summarize the supplied text in 1–3 clear sentences.';
const defaultWebUrl = 'http://localhost:3000';
const defaultNativeCallback = 'http://127.0.0.1/callback';
const usage = 'npx --yes create-4o2@latest --task "Return one English label."\n' +
  '4o2 [quickstart] --task TEXT [--where server|browser|public-http] [--call http|openai|roblox|node|python|curl|browser]\n' +
  '  [--name NAME] [--labels bug,feature,question] [--json] [--no-smoke]  (public-http lets anyone call your task)\n' +
  '  [--shell powershell|cmd|posix]  (also available for doctor)   --version, -v\n' +
  '4o2 quickstart (--service | --web | --public-keyless) [--task TEXT] [--name NAME] [--json] [--no-smoke]\n' +
  '  [--target-runtime roblox|node|python|openai|curl] [--stream-profile strict|progressive_prefix] [--base-url ORIGIN]\n' +
  '4o2 init --service  (alias for quickstart --service)\n' +
  '4o2 doctor [--app-id ID] [--task-id ID] [--state FILE] [--runtime-origin ORIGIN|null] [--assurance device|passkey] [--json]\n' +
  '4o2 eject [--out ./4o2-escape-hatch] [--task TEXT] [--task-id ID] [--labels a,b,c] [--origin ORIGIN]\n' +
  '  [--provider groq|openai|openrouter|custom] [--state FILE] [--force] [--json]\n' +
  '4o2 blackout-check [--dir .] [--json]  (offline, read-only)\n' +
  'node setup.mjs --name "Margin Notes" --url https://notes.example --out 4o2.public.json\n' +
  'node setup.mjs --name "Pocket Notes" --target file --out 4o2.file.public.json\n' +
  'Use 4o2 init --target file or 4o2 sync --target file for portable HTML. This registers a limited, any-origin task without sign-in.\n' +
  'node setup.mjs --name "Field Notes" --callback com.example.notes:/oauth2redirect --out 4o2.public.json\n' +
  'Run node setup.mjs to use 4o2.json or defaults from the current project.\n' +
  'Use 4o2 fork (or --fork) to register the public task spec with fresh private credentials.\n' +
  'Options: --task "instructions"   --server URL   --state private-file.json   --out 4o2.public.json   --no-localhost';

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return undefined;
  }
}

async function createFileOnce(path, value, mode) {
  await mkdir(dirname(path), { recursive: true, mode: mode === 0o600 ? 0o700 : 0o755 });
  const temporary = path + '.' + randomUUID() + '.tmp';
  await writeFile(temporary, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode });
  try {
    // A concurrent caller can see only complete files.
    await link(temporary, path);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  } finally {
    await unlink(temporary);
  }
  return mode === 0o600 ? readState(path) : readJson(path);
}

function damagedState() {
  return problem('invalid_state', 'The private management file is missing, damaged or incomplete.',
    'Restore the original private management backup and retry with --state pointing to that file. Keep it out of chat and source control.');
}

async function readState(path) {
  try {
    // Reject links and special files before opening them. Browser downloads
    // imported by legacy setup may still need their POSIX mode tightened.
    await privateFile(path, command === 'quickstart' || command === 'doctor');
    return await readJson(path);
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    // JSON.parse errors may quote the credential next to the syntax error.
    if (error instanceof SyntaxError) throw damagedState();
    throw error;
  }
}

// Only the project key includes the game path. OAuth still uses the browser origin.
function itchGame(value) {
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.username || url.password ||
      !/^https:\/\/(?!www\.)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.itch\.io$/.test(url.origin)) return null;
  const slug = /^\/([a-z0-9][a-z0-9_-]{0,199})\/?$/i.exec(url.pathname)?.[1];
  return slug ? url.origin + '/' + slug.toLowerCase() : null;
}

function targetKey(platform, address) {
  const input = address.trim();
  if (platform === 'web' && /^file:/i.test(input)) {
    throw problem('invalid_website', 'A double-clicked HTML file has no website origin.', values['save-only']
      ? 'Replace --url with the HTTPS website that will host the page for Passkey saves.'
      : 'Replace --url and its value with --target file only if any site may use this task. This mode has no Passkey saves.');
  }
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(?=[:/]|$)/i.test(input);
  const url = new URL(platform === 'native' || input.includes('://') ? input : (local ? 'http://' : 'https://') + input);
  if (url.username || url.password) {
    throw problem('invalid_target', 'A project address cannot contain a username or password.',
      'Use ' + (platform === 'web' ? '--url' : '--callback') + ' with a public address without embedded credentials.');
  }
  if (platform === 'web') {
    if (url.protocol === 'chrome-extension:' && !url.port && /^[a-p]{32}$/u.test(url.hostname)) {
      return 'https://' + url.hostname + '.chromiumapp.org';
    }
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) {
      throw problem('invalid_website', 'Unknown website origin.',
        'Use --url with an HTTPS site, localhost URL or chrome-extension:// followed by the 32-letter extension ID (a–p).');
    }
    return itchGame(url) ?? url.origin;
  }
  if (url.protocol === 'http:') {
    if (url.hostname === 'localhost') url.hostname = '127.0.0.1';
    url.port = '';
  }
  return url.href;
}

// Match the portable management files exported by the 4O2 registration page.
const fileTarget = name => 'open:' + name.trim().toLowerCase();
const portableState = state => state?.platform === 'web' && typeof state.target === 'string' && state.target.startsWith('open:');

function portableShipError() {
  return problem('portable_target', 'Binding this app would stop previously distributed files from working.',
    'Run 4o2 sync --url https://your-site.example to create a separate website build. Keep the file configuration.');
}

function matchesTarget(state, platform, target) {
  if (state.platform !== platform || typeof state.target !== 'string') return false;
  if (portableState(state)) return state.target === target;
  try {
    return targetKey(platform, state.target) === target;
  } catch {
    return false;
  }
}

function homepageTarget(value) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value) || /[\\\s]/u.test(value)) return undefined;
  try {
    const url = new URL(value);
    if (!url.username && !url.password) return itchGame(url) ?? url.origin;
  } catch { /* No usable HTTPS homepage. */ }
}

async function projectInputs(manifest, overrides = values) {
  const explicitTarget = overrides.url !== undefined || overrides.callback !== undefined;
  if (overrides.target !== undefined && (overrides.target !== 'file' || explicitTarget)) {
    throw new Error('Use --target file on its own, without --url or --callback.');
  }
  if (overrides.name !== undefined && (explicitTarget || overrides.target) && !manifest) return overrides;
  manifest ??= await readJson(values.config || '4o2.json');
  if (manifest !== undefined && (!record(manifest) ||
      (manifest.platform && !['web', 'native'].includes(manifest.platform)) ||
      (manifest.target !== undefined && (manifest.target !== 'file' || manifest.platform === 'native' ||
        manifest.url !== undefined || manifest.redirect_uri !== undefined || manifest.callback !== undefined)) ||
      [manifest.redirect_uri, manifest.callback].some(value => value != null && typeof value !== 'string'))) {
    throw new Error('Check the platform and target in 4o2.json.');
  }
  const redirect = manifest?.redirect_uri?.trim() || manifest?.callback?.trim() || undefined;
  if (manifest?.platform === 'web' && !manifest.url && redirect) throw new Error('Check the platform and target in 4o2.json.');
  const callback = redirect ?? (manifest?.platform === 'native' ? defaultNativeCallback : undefined);
  const target = overrides.target ?? (explicitTarget ? undefined : manifest?.target);
  const input = { name: manifest?.name, task: manifest?.task,
    ...(explicitTarget || target ? { target } : { url: manifest?.url, callback }), ...overrides };
  const needName = input.name === undefined;
  const needTarget = !target && input.url === undefined && input.callback === undefined;
  if (!needName && !needTarget) return input;
  const pkg = await readJson('package.json').catch(error => {
    if (!(error instanceof SyntaxError)) throw error;
  });
  const defaults = [];
  if (needName) {
    const name = [pkg?.displayName, pkg?.name].find(value => typeof value === 'string' && value.trim());
    input.name = (name?.trim().replace(/^@[^/]+\//u, '') || basename(process.cwd()) || 'Local Dev App').slice(0, 128);
    defaults.push('name=' + JSON.stringify(input.name));
  }
  if (needTarget) {
    input.url = homepageTarget(pkg?.homepage) ?? defaultWebUrl;
    defaults.push('url=' + input.url);
  }
  if (!target && !input.callback) defaults.push('allow_localhost=' + !values['no-localhost']);
  if (command === 'setup' && !values.json) console.error('Setup defaults: ' + defaults.join(', '));
  return input;
}

async function solveSetupChallenge(challenge) {
  const { challenge_id, salt, segments, iterations, token } = challenge;
  if (!Number.isSafeInteger(segments) || segments < 1 || segments > 8 ||
      !Number.isSafeInteger(iterations) || iterations < 1000 || iterations > 50000 ||
      typeof challenge_id !== 'string' || !challenge_id.length || challenge_id.length > 128 ||
      typeof salt !== 'string' || !salt.length || salt.length > 128 ||
      typeof token !== 'string' || !/^[A-Za-z0-9_.-]{1,1024}$/.test(token)) {
    throw new Error('Invalid setup challenge.');
  }
  const encoder = new TextEncoder();
  let cur = salt;
  for (let i = 0; i < segments; i++) {
    const key = await crypto.subtle.importKey('raw', encoder.encode(cur), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256',
      salt: encoder.encode(challenge_id + ':' + i), iterations }, key, 256);
    cur = Buffer.from(bits).toString('base64url');
  }
  return token + '.' + cur;
}

function problem(code, message, hint, details) {
  return Object.assign(new Error(message), { code, hint, details });
}

function mismatch(app_id) {
  return problem('credential_mismatch_or_claimed', 'The management credential cannot access this app.',
    'Restore its private management file with --state, or open /dev with the Passkey that claimed it. If you forked this project, run 4o2 fork.', { app_id });
}

async function replaceJson(path, value, mode) {
  await mkdir(dirname(path), { recursive: true, mode: mode === 0o600 ? 0o700 : 0o755 });
  return replaceFile(path, JSON.stringify(value, null, 2) + '\n', mode);
}

async function replaceFile(path, content, mode) {
  const temp = path + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(temp, content, { flag: 'wx', mode });
    await rename(temp, path);
  } finally {
    await unlink(temp).catch(error => { if (error.code !== 'ENOENT') throw error; });
  }
}

function serverOrigin(value) {
  const api = new URL(value);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(api.hostname);
  if (api.username || api.password || api.pathname !== '/' || api.search || api.hash ||
      !(api.protocol === 'https:' || (api.protocol === 'http:' && local))) throw new Error('Use an HTTPS server origin or HTTP loopback.');
  return api.origin;
}

function validState(state, server) {
  return state?.version === 1 && state.server === server && typeof state.owner_token === 'string' &&
    /^[a-zA-Z0-9_-]{32,256}$/.test(state.owner_token) &&
    (state.slot_map === undefined || validMap(state.slot_map)) &&
    (state.current_slots === undefined || validMap(state.current_slots)) &&
    (state.slot_history === undefined || record(state.slot_history) && Object.entries(state.slot_history)
      .every(([alias, ids]) => aliasPattern.test(alias) && Array.isArray(ids) && ids.every(validId)));
}

async function discover(input, prior, output, explicitState) {
  const legacy = command === 'setup';
  const server = serverOrigin(values.server || process.env.O4O2_SERVER || (!legacy && (prior?.server || explicitState?.server)) || 'https://4o2.org');
  const saveOnlyOutput = prior?.slot_id === null && prior.slots === undefined;
  if (prior !== undefined && (prior?.server !== server || !validId(prior.app_id) || (!saveOnlyOutput && !validId(prior.slot_id)) ||
      (prior.slots !== undefined && !validMap(prior.slots)) ||
      Object.keys(prior).some(key => !['server', 'app_id', 'slot_id', 'slots'].includes(key)))) {
    throw new Error('Choose an empty output path or an existing public 4O2 configuration for this server.');
  }
  const portable = input.target === 'file';
  if (typeof input.name !== 'string' || !input.name.trim() || (!portable && Boolean(input.url) === Boolean(input.callback))) throw new Error(usage);
  let platform = input.callback ? 'native' : 'web';
  let target = portable ? fileTarget(input.name) : targetKey(platform, input.callback || input.url);
  const forking = command === 'fork';
  const key = [server, process.cwd(), ...(forking ? ['fork', output] : [platform, target])];
  const identity = createHash('sha256').update(key.join('\0')).digest('hex').slice(0, 32);
  let path = resolve(values.state || join(configDir, identity + '.json'));
  if (output === path || resolve(values.config || '4o2.json') === path) throw new Error('Use different paths for the private file and the public IDs.');
  let state = values.state ? explicitState : await readState(path);
  if (!legacy && !forking && !values.state && (prior ? !validState(state, server) || state.app_id !== prior.app_id : !state)) {
    const entries = await readdir(configDir, { withFileTypes: true }).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return [];
    });
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
      const candidatePath = join(configDir, entry.name);
      const candidate = await readJson(candidatePath).catch(() => undefined);
      if (!validState(candidate, server)) continue;
      const match = prior ? candidate.app_id === prior.app_id :
        candidate.project_dir === process.cwd() && matchesTarget(candidate, platform, target);
      if (match) {
        path = candidatePath;
        state = candidate;
        break;
      }
    }
  }
  const outputBeforeSync = prior;
  if (command === 'ship' && portableState(state)) throw portableShipError();
  if (state && (portable || portableState(state)) && !matchesTarget(state, platform, target)) {
    throw problem('target_mismatch', 'This management file belongs to another delivery target.',
      'Use separate private files and public outputs for portable files and websites.');
  }
  // A CLI target override belongs to this fork. Ordinary retries and syncs should
  // keep using it even when the shared task spec still describes the upstream site.
  if (!portable && (forking || command === 'sync') && state?.fork_target && !values.url && !values.callback) {
    platform = state.platform;
    target = state.target;
    input.callback = platform === 'native' ? state.fork_target : undefined;
    input.url = platform === 'web' ? state.fork_target : undefined;
  }
  const game = platform === 'web' && itchGame(target);
  const oldCreator = game && state?.target === new URL(game).origin && state.name === input.name.trim() &&
    (values.state || prior?.app_id && state.app_id === prior.app_id);
  if (state && (game || state.platform === 'web' && itchGame(state.target)) && !oldCreator &&
      !matchesTarget(state, platform, target)) {
    throw problem('target_mismatch', 'This management file belongs to another game.',
      'Choose the matching project URL and public IDs, or use a separate --out for the new game.');
  }
  if (forking) {
    // Retry an interrupted fork with its own credential. Never reuse an imported owner file.
    if (state && (!Object.hasOwn(state, 'fork_source_app') || state.project_dir !== process.cwd() ||
        (prior && state.fork_source_app !== prior.app_id && state.app_id !== prior.app_id))) {
      throw new Error('Choose a fresh private --state path for this fork.');
    }
    prior = undefined;
  }
  if (prior && state?.app_id && state.app_id !== prior.app_id) throw mismatch(prior.app_id);
  const existingState = state !== undefined;
  if (state === undefined) {
    if (prior) throw problem('credential_mismatch_or_claimed', 'This app is already registered. Restore its private management file with --state.',
      mismatch(prior.app_id).hint, { app_id: prior.app_id });
    if (!['setup', 'init', 'sync', 'fork'].includes(command)) throw new Error('Run 4o2 sync or supply the private management file with --state.');
    state = await createFileOnce(path, { version: 1, server, name: input.name.trim(), platform, target, project_dir: process.cwd(),
      ...(forking && { fork_source_app: outputBeforeSync?.app_id ?? null,
        fork_target: values.url ? game || values.url : values.callback }),
      owner_token: randomBytes(32).toString('base64url') }, 0o600);
  }
  if (!validState(state, server)) throw damagedState();
  if (!oldCreator && (legacy || (!prior && !state.app_id)) && state.target && !matchesTarget(state, platform, target)) {
    throw new Error('This private file belongs to a different app target.');
  }
  credential = state.owner_token;
  return { server, state, path, prior, outputBeforeSync, output, target, existingState, appId: prior?.app_id || state.app_id };
}

async function request(ctx, route, method = 'GET', body, extraHeaders = {}) {
  const setup = ['/v1/dev/setup', '/v1/dev/apps/setup', '/v1/dev/quickstart', '/v1/dev/previews'].includes(route);
  const timeout = route.endsWith('/calibration') ? 120000 : command === 'setup' && !setup ? 5000 : 20000;
  const response = await fetch(ctx.server + route, {
    method, headers: { authorization: 'Bearer ' + ctx.state.owner_token, 'content-type': 'application/json',
      ...extraHeaders },
    redirect: 'error', body: JSON.stringify(body), signal: AbortSignal.timeout(timeout),
  }).catch(error => {
    throw problem('network_error', error.message, 'Check the server address and connection, then retry the command.');
  });
  if (response.ok) return response.json().catch(() => {
    throw problem('invalid_response', 'The server returned an unreadable reply.', 'Check the connection and retry.');
  });
  if (ctx.appId && [401, 404].includes(response.status)) throw mismatch(ctx.appId);
  const failure = await response.json().catch(() => ({}));
  if (setup && !extraHeaders['X-4O2-Challenge-Proof'] && response.status === 429 && failure.error === 'challenge_required' && failure.challenge) {
    return request(ctx, route, method, body, { 'X-4O2-Challenge-Proof': await solveSetupChallenge(failure.challenge) });
  }
  if (command === 'quickstart' || command === 'doctor') {
    const code = publicCode(failure.error);
    // Older quickstart servers reject the labels field before provisioning.
    // Only retry that specific schema rejection, never an ambiguous mint.
    if (route === '/v1/dev/quickstart' && body.labels && response.status === 400 && code === 'invalid_quickstart' &&
        typeof failure.explanation === 'string' && failure.explanation.endsWith('Optional fields are where, call, name and stream.')) {
      const { labels, ...compatible } = body;
      ctx.clientLabelsOnly = true;
      return request(ctx, route, method, compatible);
    }
    throw Object.assign(problem(code, 'HTTP ' + response.status + ' on ' + route, remedy(code, ctx)), { status: response.status });
  }
  throw problem(failure.error || 'request_failed', (setup ? 'Setup' : method + ' ' + route) + ' returned HTTP ' +
    response.status + ': ' + (failure.explanation || failure.error || 'request failed'),
    failure.explanation || (response.status === 409 ? 'Read the current app settings and retry sync.' : 'Check the request and run 4o2 status.'));
}

function appRoute(ctx, suffix = '') {
  return '/v1/dev/apps/' + encodeURIComponent(ctx.appId) + suffix;
}

async function saveState(ctx, fields) {
  const latest = await readState(ctx.path);
  if (!validState(latest, ctx.server) || latest.owner_token !== ctx.state.owner_token ||
      latest.app_id && ctx.appId && latest.app_id !== ctx.appId) {
    throw mismatch(ctx.appId);
  }
  const state = { ...latest, ...fields };
  if (fields.slot_map) state.slot_map = { ...latest.slot_map, ...fields.slot_map };
  if (fields.slot_history) state.slot_history = { ...latest.slot_history, ...fields.slot_history };
  const original = canonical(latest), wanted = canonical(state);
  for (let attempt = 0; wanted !== original; attempt++) {
    try {
      await replaceJson(ctx.path, state, 0o600);
      break;
    } catch (error) {
      // Concurrent Windows setup processes can temporarily block replacement.
      // Only retry an unchanged file, and never overwrite a conflicting update.
      if (process.platform !== 'win32' || error.code !== 'EPERM' || error.syscall !== 'rename') throw error;
      await delay(10 * (attempt + 1));
      const current = canonical(await readState(ctx.path));
      if (current === wanted) break;
      if (current !== original || attempt >= 3) throw error;
    }
  }
  ctx.state = state;
}

async function recoverV1(ctx) {
  const { apps } = await request(ctx, '/v1/dev/apps');
  if (!apps.length) return;
  const matches = apps.filter(app => {
    if (portableState(ctx.state)) return app.open_origin && fileTarget(app.name) === ctx.target;
    if (ctx.state.platform === 'native') return app.platform === 'native' && app.redirect_uris.includes(ctx.target);
    if (app.project_url) return app.project_url === ctx.target;
    return app.origin === ctx.target || (itchGame(ctx.target) && app.origin === ctx.state.target && app.name === ctx.state.name);
  });
  if (matches.length !== 1) throw new Error('Select the app using its public configuration with --out.');
  ctx.appId = matches[0].app_id;
  const fields = { app_id: ctx.appId };
  if (command === 'test' || command === 'status') {
    const { slots } = await request(ctx, appRoute(ctx, '/slots'));
    if (slots.length === 1) fields.slot_id = slots[0].slot_id;
  }
  await saveState(ctx, fields);
}

async function setupApp(ctx, input, task, saveOnly = false) {
  const legacy = command === 'setup';
  const id = legacy && !itchGame(ctx.target) ? ctx.prior?.app_id : ctx.appId;
  const allow = legacy || !id || values['no-localhost'] ? !values['no-localhost'] : undefined;
  const callback = input.callback?.trim().replace(/^http:\/\/localhost(?=[:/?#]|$)/i, 'http://127.0.0.1');
  const target = input.target === 'file' ? {} : input.callback
    ? { platform: 'native', redirect_uri: callback } : { url: itchGame(ctx.target) ?? input.url.split(/[?#]/, 1)[0], allow_localhost: allow };
  const app = await request(ctx, '/v1/dev/setup', 'POST', { name: input.name, ...target,
    ...(saveOnly ? { mode: 'save-only' } : { task: task || undefined, trust_mode: values['trust-mode'] }), ...(id && { app_id: id }) });
  if (id && app.app_id !== id) throw mismatch(id);
  if (input.target === 'file' && app.open_origin !== true) throw new Error('Setup did not confirm an any-origin task for file delivery.');
  if (!legacy && (!validId(app.app_id) || (!validId(app.slot_id) && !(saveOnly && app.slot_id === null)))) {
    throw new Error('Setup returned invalid app or slot IDs.');
  }
  ctx.appId = app.app_id;
  if (validId(app.app_id) && (ctx.state.app_id !== app.app_id || !ctx.state.slot_id)) {
    await saveState(ctx, { app_id: app.app_id, ...(!saveOnly && { slot_id: app.slot_id }) });
  }
  return app;
}

function runtimeOrigin(value, allowPage = false) {
  if (value === undefined || value === 'null' || /^chrome-extension:\/\/[a-p]{32}$/.test(value)) return value;
  // Page URLs are a convenience for diagnostics only. Eject --origin
  // configures access and still requires an exact origin.
  if (allowPage && typeof value === 'string') {
    const raw = value.trim();
    if (!/[?#\\\s\u0000-\u001f\u007f]/u.test(raw)) {
      const extension = /^(chrome-extension:\/\/[a-p]{32})(?:\/|$)/u.exec(raw);
      if (extension) return extension[1];
      if (/^https?:\/\/[^/]/i.test(raw)) {
        try {
          const url = new URL(raw);
          if (!url.username && !url.password) return url.origin;
        } catch { /* Fall through to the safe diagnostic. */ }
      }
    }
  }
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol) && [url.origin, url.origin + '/'].includes(value)) return url.origin;
  } catch { /* Report only the expected format, never the supplied URL. */ }
  throw problem('invalid_runtime_origin', 'Invalid runtime origin.',
    'Use --runtime-origin with location.origin from the running page, without credentials, queries or fragments. For a local file use --runtime-origin null.');
}

function checkup(ctx, slot_id) {
  const runtime_origin = values['runtime-origin'] ?? (portableState(ctx.state) ? 'null' : undefined);
  return request(ctx, appRoute(ctx, '/checkup'), 'POST', { slot_id, runtime_origin, assurance: values.assurance });
}

function checkOptions() {
  values['runtime-origin'] = runtimeOrigin(values['runtime-origin'], true);
  if (values.assurance !== undefined && !['device', 'passkey'].includes(values.assurance)) {
    throw problem('invalid_assurance', 'Unknown browser assurance.', 'Use --assurance device or --assurance passkey.');
  }
}

async function checkTasks(ctx, slots, first) {
  const checks = Object.create(null);
  const byId = new Map();
  for (const [alias, id] of Object.entries(slots)) {
    if (!byId.has(id)) byId.set(id, await checkup(ctx, id));
    checks[alias] = byId.get(id);
  }
  return { checkup: byId.get(first) ?? await checkup(ctx, first), checks };
}

async function legacySetup(ctx, input) {
  const app = await setupApp(ctx, input, input.task);
  if (ctx.output) {
    const config = ctx.prior ?? await createFileOnce(ctx.output, { server: ctx.server, app_id: app.app_id, slot_id: app.slot_id }, 0o644);
    if (config?.server !== ctx.server || config.app_id !== app.app_id || config.slot_id !== app.slot_id) {
      throw new Error('The public output file contains a different configuration. Its contents were preserved.');
    }
  }
  const receipt = await checkup(ctx, app.slot_id).catch(() => null);
  console.error('Private management file: ' + ctx.path);
  return { ...app, checkup: receipt };
}

function taskEntries(manifest) {
  const tasks = manifest.tasks === undefined ? { default: manifest } : manifest.tasks;
  if (!record(tasks) || !Object.keys(tasks).length) throw new Error('Set task or a non-empty tasks object in the configuration.');
  return Object.entries(tasks).map(([alias, spec]) => {
    if (!aliasPattern.test(alias) || !record(spec)) throw new Error('Use a task object and a 1–64 character alphanumeric, dash or underscore alias.');
    const system_prompt = spec.task ?? spec.system_prompt;
    const schema = spec.schema === undefined ? spec.output_schema : spec.schema;
    const modality = spec.modality ?? (schema === undefined ? 'text' : 'strict_json');
    const capability_tier = spec.tier ?? spec.capability_tier ?? 't1-lite';
    const max_tokens_cap = spec.max_output_tokens ?? spec.max_tokens_cap;
    if (typeof system_prompt !== 'string' || !system_prompt.trim() ||
        !['text', 'strict_json', 'light_vision'].includes(modality) || !['t1-lite', 't2-core', 't3-deep'].includes(capability_tier) ||
        (max_tokens_cap !== undefined && (!Number.isSafeInteger(max_tokens_cap) || max_tokens_cap < 1)) || (schema !== undefined && !record(schema))) {
      throw new Error('Check the prompt, modality, tier, schema and token cap for task ' + alias + '.');
    }
    return [alias, { system_prompt, modality, capability_tier, max_tokens_cap, ...(schema && { output_schema_json: schema }) }];
  });
}

function canonical(value) {
  return JSON.stringify(value, (_, item) => record(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
}

function creationId(ctx, alias) {
  const bytes = createHmac('sha256', ctx.state.owner_token).update(JSON.stringify(['4o2 slot', ctx.appId, alias])).digest();
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = bytes.toString('hex');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join('-');
}

// Old downloads keep calling the published UUID. Only instruction edits
// within the same input, output and budget contract can update it in place.
function slotContract(slot) {
  return canonical([slot.modality, slot.output_schema_json ?? null, slot.capability_tier, slot.max_tokens_cap]);
}

function requireActive(slot) {
  if (slot?.retired) throw problem('slot_retired', 'The selected task was explicitly retired.',
    'Run 4o2 restore ' + slot.slot_id + ' for this project before syncing that version.', { slot_id: slot.slot_id });
}

async function syncSaves(ctx, input) {
  const app = await setupApp(ctx, input, undefined, true);
  const capabilities = await request(ctx, appRoute(ctx, '/capabilities'));
  if (capabilities.app_id !== app.app_id || capabilities.cloud_save !== true) throw new Error('Cloud save binding unconfirmed.');
  // A request for saves must never publish, unpublish or replace a task binding.
  const config = ctx.prior ?? { server: ctx.server, app_id: app.app_id, slot_id: null };
  if (!values['no-out']) await writePublic(ctx, config);
  return { ok: true, ...config, capabilities };
}

async function sync(ctx, input, manifest, entries) {
  const firstPrompt = entries[0][1].system_prompt;
  // Setup accepts 4096 characters. The slot endpoint accepts longer instructions.
  const app = await setupApp(ctx, input, !ctx.appId && firstPrompt.length <= 4096 ? firstPrompt : undefined);
  const route = appRoute(ctx, '/slots');
  const inventory = new Map((await request(ctx, route)).slots.map(slot => [slot.slot_id, slot]));
  const bindings = new Map(Object.entries({ ...ctx.state.slot_map, ...ctx.prior?.slots }));
  const slots = Object.create(null);
  const created = [], updated = [], unchanged = [], preserved = [];
  for (const [alias, fields] of entries) {
    let id = bindings.get(alias);
    if (!manifest.tasks && !ctx.prior?.slots && !bindings.size) id = ctx.prior?.slot_id || ctx.state.slot_id || app.slot_id;
    else if (!id && !Object.keys(slots).length && !bindings.size) id = app.slot_id;
    const saved = Object.hasOwn(ctx.state.slot_map ?? {}, alias) ? ctx.state.slot_map[alias] : undefined;
    const history = Object.hasOwn(ctx.state.slot_history ?? {}, alias) ? ctx.state.slot_history[alias] : [];
    // A lost create response or failed checkup can leave the public binding
    // one release behind the private state. Search this alias's history only.
    let creationKey = creationId(ctx, alias);
    let current = inventory.get(id) ?? inventory.get(saved) ?? inventory.get(creationKey);
    const previous = current?.slot_id;
    const starter = app.status === 'created' && !ctx.prior?.slot_id && previous === app.slot_id;
    // Web setup historically used light_vision for single text tasks. Keep
    // that capability unless the author explicitly requests another format.
    if (!starter && !manifest.tasks && !manifest.modality && !fields.output_schema_json &&
        current?.modality === 'light_vision') fields.modality = current.modality;
    // An omitted cap inherits the published contract. On creation the server
    // chooses the cap alongside the task defaults.
    fields.max_tokens_cap ??= current?.max_tokens_cap;
    const contract = slotContract(fields);
    if (current && !starter && slotContract(current) !== contract) {
      creationKey = creationId(ctx, ['release', alias, contract]);
      current = [saved, ...history, creationKey].map(key => inventory.get(key))
        .find(slot => slot && slotContract(slot) === contract && slot.system_prompt === fields.system_prompt);
      if (!current && inventory.has(creationKey)) {
        // A previous release with this contract now has different instructions.
        // Keep it intact when reverting instead of rewriting a historical slot.
        creationKey = creationId(ctx, ['release', alias, contract, fields.system_prompt]);
        current = inventory.get(creationKey);
        if (current && (slotContract(current) !== contract || current.system_prompt !== fields.system_prompt)) {
          throw problem('slot_conflict', 'The saved release changed.', 'Run 4o2 status and inspect the task before retrying.');
        }
      }
    }
    requireActive(current);
    const trust = values['trust-mode'];
    if (current && current.system_prompt === fields.system_prompt && slotContract(current) === contract &&
        (trust === undefined || (current.trust_mode ?? current.trustMode) === trust)) {
      id = current.slot_id;
      unchanged.push(alias);
    } else {
      const slot = await request(ctx, route, 'POST', { ...fields, trust_mode: trust,
        ...(current && { slot_id: current.slot_id, expected_version: current.version }) },
        current ? {} : { 'Idempotency-Key': creationKey });
      if (!validId(slot.slot_id)) throw new Error('The server returned an invalid slot ID.');
      id = slot.slot_id;
      (current ? updated : created).push(alias);
    }
    slots[alias] = id;
    if (previous && previous !== id) preserved.push({ alias, slot_id: previous, replacement: id });
    if (saved !== id) {
      const past = [...new Set([previous, saved, ...history])].filter(key => key && key !== id);
      await saveState(ctx, { slot_map: { [alias]: id },
        ...(past.length && { slot_history: { [alias]: past } }) });
    }
  }
  const slot_id = slots[entries[0][0]];
  const receipts = await checkTasks(ctx, slots, slot_id);
  const config = { server: ctx.server, app_id: app.app_id, slot_id, ...(manifest.tasks && { slots }) };
  await saveState(ctx, { slot_id, current_slots: slots });
  if (!values['no-out']) await writePublic(ctx, config);
  return { ok: true, ...config, slots, created, updated, unchanged, ...(preserved.length && { preserved }), ...receipts };
}

async function writePublic(ctx, config) {
  const existing = await readJson(ctx.output);
  const onDisk = existing === undefined ? await createFileOnce(ctx.output, config, 0o644) : existing;
  if (canonical(onDisk) !== canonical(config)) {
    if (canonical(onDisk) !== canonical(ctx.outputBeforeSync)) throw new Error('The public configuration changed during sync. Retry sync.');
    await replaceJson(ctx.output, config, 0o644);
  }
}

async function setRetired(ctx, id, retired) {
  if (!validId(id)) throw new Error('Use the full task UUID from 4o2 status.');
  const route = appRoute(ctx, '/slots');
  const current = (await request(ctx, route)).slots.find(slot => slot.slot_id === id);
  if (!current) throw new Error('This task does not belong to this project.');
  const active = [ctx.prior?.slot_id, ctx.state.slot_id, ...Object.values(ctx.prior?.slots ?? {}),
    ...Object.values(ctx.state.current_slots ?? ctx.state.slot_map ?? {})];
  if (retired && active.includes(id)) throw problem('active_binding', 'The current build still uses this task.',
    'Sync its replacement and verify the build before retiring an older UUID.');
  const changed = Boolean(current.retired) !== retired;
  const slot = changed ? await request(ctx, route, 'POST', { slot_id: id, expected_version: current.version, retired }) : current;
  if (Boolean(slot.retired) !== retired) throw new Error('The server did not confirm the requested task status.');
  return { ok: true, app_id: ctx.appId, slot_id: id, retired, changed, version: slot.version };
}

async function calibration(ctx, alias) {
  if (values.save && !values.expected?.trim()) throw new Error('Provide --expected with --save.');
  const ids = new Map(Object.entries({ ...ctx.state.slot_map, ...ctx.prior?.slots }));
  const slot = alias === undefined ? ctx.prior?.slot_id || ctx.state.slot_id : ids.get(alias) || alias;
  if (!validId(slot)) throw new Error('Choose a configured slot alias or UUIDv4.');
  if (values.input !== undefined && values['input-file'] !== undefined) throw new Error('Choose one sample input source.');
  let sample = values.input;
  if (values['input-file'] !== undefined) sample = await readFile(values['input-file'], 'utf8');
  if (sample === undefined && !process.stdin.isTTY) {
    process.stdin.setEncoding('utf8');
    sample = '';
    for await (const chunk of process.stdin) sample += chunk;
  }
  if (!sample?.trim()) throw new Error('Supply --input, --input-file or a sample on stdin.');
  let parsed;
  try { parsed = JSON.parse(sample); } catch { /* Plain text sample. */ }
  // The matcher accepts message/part arrays. Other JSON documents are model input text.
  if (Array.isArray(parsed)) sample = parsed;
  else if (record(parsed) && Array.isArray(parsed.messages)) sample = parsed.messages;
  else if (record(parsed)) sample = JSON.stringify(parsed);
  const result = await request(ctx, appRoute(ctx, '/slots/' + slot + '/calibration'), 'POST',
    { sample_input: sample, preview_only: !values.save, expected_output: values.expected });
  if (result.status === 'failed' || result.feasible === false) throw problem('calibration_failed',
    'No candidate passed the saved calibration.', 'Review the sample and expected output, then rerun test.', { calibration: result });
  return result;
}

async function ship(ctx, url, manifest, configPath) {
  const origin = homepageTarget(url);
  if (!origin) throw new Error('Supply an HTTPS production URL to 4o2 ship.');
  if (itchGame(origin) || itchGame(ctx.target)) {
    throw problem('game_target', 'Ship only promotes a website origin and cannot preserve the game path.',
      'Keep this project. For a new game use 4o2 sync --url https://creator.itch.io/game --out game.public.json with a separate output.');
  }
  const { redirect_uris, allow_localhost } = await request(ctx, appRoute(ctx), 'PATCH',
    { origin, allow_localhost: !values['disallow-localhost'] });
  await saveState(ctx, { target: origin, app_id: ctx.appId, project_dir: process.cwd(), fork_target: undefined });
  if (manifest) await replaceJson(configPath, { ...manifest, url: origin }, 0o644);
  return { ok: true, app_id: ctx.appId, origin, redirect_uris, allow_localhost };
}

async function status(ctx) {
  const { slots } = await request(ctx, appRoute(ctx, '/slots'));
  const { apps } = await request(ctx, '/v1/dev/apps');
  const app = apps.find(entry => entry.app_id === ctx.appId);
  if (!app) throw mismatch(ctx.appId);
  const first = ctx.prior?.slot_id || ctx.state.slot_id || slots.find(slot => !slot.retired)?.slot_id || slots[0]?.slot_id;
  if (!first) return { ok: true, app, slots, checks: {}, checkup: null, capabilities: await request(ctx, appRoute(ctx, '/capabilities')) };
  const bindings = ctx.prior ? ctx.prior.slots ?? { default: first } :
    ctx.state.current_slots ?? ctx.state.slot_map ?? { default: first };
  const receipts = await checkTasks(ctx, bindings, first);
  const feedback = await request(ctx, appRoute(ctx, '/feedback'));
  return { ok: true, app, slots, ...receipts, feedback };
}

async function initManifest(path, manifest, input) {
  if (manifest && (manifest.target === 'file') !== (input.target === 'file')) {
    throw new Error('Existing project preserved. Use 4o2 sync --target file or 4o2 sync --url URL for a separate build.');
  }
  if (manifest !== undefined) return manifest;
  let name = input.name, task = input.task || defaultTask;
  let address = input.callback || input.url;
  const defaultPlatform = input.callback || /^[a-z][a-z0-9+-]*(?:\.[a-z0-9+-]+)+:(?![0-9])/i.test(address) ? 'native' : 'web';
  let platform = defaultPlatform;
  if (tty && !values.yes && !values.json) {
    const rl = createInterface({ input: process.stdin, output: process.stderr });
    const ask = async (label, fallback) => (await rl.question(label + ' [' + fallback + ']: ')).trim() || fallback;
    try {
      name = await ask('App name', name);
      if (input.target !== 'file') {
        platform = (await ask('Website / Chrome extension (web) or Desktop, mobile, or CLI (native)', platform)).toLowerCase();
        if (platform !== 'web' && platform !== 'native') throw new Error('Choose web or native for the project type.');
        address = platform === 'native'
          ? await ask('Native callback (optional)', defaultPlatform === 'native' ? address : defaultNativeCallback)
          : await ask('Website or Chrome extension URL', defaultPlatform === 'web' ? address : defaultWebUrl);
      }
      if (!values['save-only']) task = await ask('First AI task', task);
    } finally { rl.close(); }
  }
  const target = input.target === 'file' ? { target: 'file' } : platform === 'native'
    ? { platform, redirect_uri: address } : { url: itchGame(targetKey('web', address)) ?? address.split(/[?#]/, 1)[0] };
  if (target.redirect_uri) targetKey('native', target.redirect_uri);
  return createFileOnce(path, { name, ...target, ...(values['save-only'] ? { requires: ['sync'] } : { task }) }, 0o644);
}

function previewHtml(server, {taskId, ticket, maxCalls, expiresAt}) {
  const nonce = randomBytes(16).toString('base64');
  const access = JSON.stringify({version:1,taskId,ticket});
  const origin = JSON.stringify(server);
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; connect-src ${server}; style-src 'nonce-${nonce}'; form-action 'none'; base-uri 'none'">
<meta name="referrer" content="no-referrer"><title>4O2 preview</title>
<style nonce="${nonce}">
body{margin:10vh auto;padding:0 22px;max-width:36em;font:17px/1.55 system-ui;color:#262724;background:#fbfaf6}
h1{font:2.1em Georgia,serif}small{color:#51564d}textarea,button{font:inherit;padding:.65em;border:1px solid #b9bdb0;border-radius:.4em}
textarea{width:100%;box-sizing:border-box;margin:8px 0}button{color:white;background:#27594a;padding:.55em 1.5em}
button:disabled{opacity:.5}output{display:block;white-space:pre-wrap;overflow-wrap:anywhere;margin-top:1.4em}
</style>
<h1>Temporary preview</h1>
<p>Up to ${maxCalls} calls · Ends ${new Date(expiresAt).toUTCString()}</p>
<p>Keep this file private. The first browser key to use it claims access. Keep this tab open.</p>
<form id="form"><label for="input">Try a non-sensitive example</label>
<textarea id="input" rows="5" required></textarea>
<p><small>Run sends this text to ${server} and its model provider.</small></p>
<button id="send" disabled>Run</button><output id="result" aria-live="polite">Waiting for the online service.</output></form>
<script src="${server}/v1/4o2.js" nonce="${nonce}"></script>
<script nonce="${nonce}">
const form=document.getElementById("form"), input=document.getElementById("input"),
      result=document.getElementById("result"), send=document.getElementById("send");
let client;
form.onsubmit=async event=>{
  event.preventDefault();
  if(!client||send.disabled||!input.value.trim())return;
  send.disabled=true;
  result.textContent="Working…";
  try{
    const reply=await client.run(input.value);
    result.textContent=reply.outputText;
  }catch(error){
    const ended=["trial_cap_exhausted","preview_denied"].includes(error.code);
    result.textContent=ended?"This invitation has ended or was claimed elsewhere. Your text is still here.":
      "No reply. Your text is still here. Another attempt may use another call.";
  }finally{send.disabled=false;}
};
try{
  client=O4O2.use({invitation:${access},authOrigin:${origin},allowOnline:true});
  send.disabled=false;
  result.textContent="";
}catch{result.textContent="The service could not load. Check your connection and reopen the file.";}
</script></html>`;
}

async function preview(args) {
  const creating = command === 'preview';
  const allowed = ['server','json',...(creating ? ['task','calls','minutes','trust-mode'] : [])];
  if (Object.keys(values).some(k => !allowed.includes(k)) || (creating ? args.length : args.length !== 1 || !validId(args[0]))) {
    throw new Error('Use preview --task TEXT --calls N --minutes N, preview-status ID or preview-stop ID.');
  }
  const server = serverOrigin(values.server ?? 'https://4o2.org');
  const root = join(configDir,'preview-owners');
  const route = '/v1/dev/previews';
  if (!creating) {
    const state = await readState(join(root,args[0]+'.json'));
    if (!validState(state,server) || state.previewId !== args[0]) throw new Error('Missing preview owner or mismatched server.');
    credential = state.owner_token;
    const status = await request({server,state},route+'/'+args[0],command==='preview-stop'?'DELETE':'GET');
    return printJson({previewId:args[0],active:status.active,remainingCalls:status.remainingCalls,expiresAt:status.expiresAt});
  }
  const maxCalls = Number(values.calls), minutes = Number(values.minutes);
  if (!values.task?.trim() || !Number.isInteger(maxCalls) || maxCalls < 1 || maxCalls > 100 ||
      !Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
    throw new Error('Provide --task TEXT, --calls 1..100 and --minutes 1..1440.');
  }
  credential = randomBytes(32).toString('base64url');
  const state = {version:1,server,owner_token:credential};
  const ctx = {server,state};
  const expiresAt = Date.now() + minutes*60000;
  const result = await request(ctx,route,'POST',{version:1,task:values.task,maxCalls,expiresAt,trustMode:values['trust-mode']});
  const id = result.previewId;
  if (!validId(id)) throw new Error('Missing preview ID.');
  const invitations = join(configDir,'invitations');
  const file = join(invitations,id+'.html');
  try {
    if (result.version !== 1 || !validId(result.taskId) || typeof result.ticket !== 'string' ||
        !/^[A-Za-z0-9_-]{43}$/.test(result.ticket) || result.expiresAt !== expiresAt || result.maxCalls !== maxCalls) {
      throw new Error('Unexpected preview terms.');
    }
    await mkdir(root,{recursive:true,mode:0o700});
    await mkdir(invitations,{recursive:true,mode:0o700});
    await writeFile(join(root,id+'.json'),JSON.stringify({...state,previewId:id}),{flag:'wx',mode:0o600});
    await writeFile(file,previewHtml(server,result),{flag:'wx',mode:0o600});
  } catch (error) {
    await request(ctx,route+'/'+id,'DELETE').catch(()=>{});
    throw error;
  }
  printJson({previewId:id,file,maxCalls,expiresAt});
}

function manifestNeeds(manifest) {
  const declared = manifest.requires === undefined ? [] : manifest.requires;
  if (!Array.isArray(declared)) throw new Error('Expected a list of required capabilities.');
  const task = manifest.task !== undefined || manifest.system_prompt !== undefined || manifest.tasks !== undefined;
  return [...new Set([...declared, ...(manifest.mode === 'save-only' ? ['sync'] : []), ...(task ? ['execute'] : [])])];
}

// This branch runs before project defaults, owner lookup and network setup.
// Inputs describe needs, not product categories. Never print the manifest.
async function plan() {
  if (Object.keys(values).some(k => !['json','config','url','callback','target','task','need','provides','local-only','allow-online','has-local','outbound','trust-mode'].includes(k))) {
    throw new Error('Plan accepts only public settings and local constraints.');
  }
  const { outbound } = values;
  if (outbound !== undefined && !['none', 'selected', 'allow'].includes(outbound)) {
    throw new Error('Use --outbound none, selected or allow.');
  }
  const localOnly = values['local-only'] || outbound === 'none';
  if (localOnly && (values['allow-online'] || (outbound && outbound !== 'none'))) {
    throw new Error('Conflicting network permissions.');
  }
  // The policy describes the intended runtime boundary. It never grants consent.
  const report = result => printJson(outbound === undefined ? result : { ...result, outboundPolicy: outbound });
  let manifest;
  try { manifest = await readJson(resolve(values.config || '4o2.json')); }
  catch { throw new Error('Cannot read public settings.'); }
  if ((values.config || manifest !== undefined) && !record(manifest)) throw new Error('Expected a public manifest.');
  const publicConfig = manifest ?? {};
  const needs = values.need === undefined ? manifestNeeds({ ...publicConfig, ...(values.task && { task: values.task }) })
    : values.need.split(',').map(k => k.trim());
  const override = values.url !== undefined || values.callback !== undefined || values.target !== undefined;
  const input = override ? values : publicConfig;
  const native = input.callback ?? input.redirect_uri;
  const target = input.url ? 'web' : native ? 'native' : input.target === 'file' ? 'file' : 'unknown';
  if (input.target !== undefined && input.target !== 'file' || [input.url,native,input.target].filter(Boolean).length > 1) {
    return report({version:1, decision:'blocked', reason:'ambiguous_target', verified:false, network:false, writes:false});
  }
  try {
    if (input.url) targetKey('web',input.url);
    if (native) targetKey('native',native);
  } catch {
    return report({version:1, decision:'blocked', reason:'invalid_target', verified:false, network:false, writes:false});
  }
  const provides = (values.provides ?? '').split(',').map(s=>s.trim()).filter(Boolean);
  if (values['has-local']) provides.push('execute');
  return report(planUse({ target, requires: needs, provides, version: publicConfig.version, trustMode: values['trust-mode'],
    localOnly: localOnly || publicConfig.localOnly, allowOnline: values['allow-online'] }));
}

// BEGIN use-plan
// Pure decision function embedded in both standalone distributions by sync-use-plan.mjs.
// A plan does not confer authority. Only the host supplies executable handlers.
function planUse(spec = {}) {
  const { requires, provides = [], execute, handlers = {}, namespace, invitation,
    appId, taskId, allowOnline, localOnly, version = 1 } = spec;
  const trustMode = spec.trustMode ?? spec.trust_mode ?? 'open-horizon';
  const builtin = ['draft','portable-save','execute','sync','preview'];
  const valid = k => typeof k === 'string' && /^[a-z][a-z0-9._-]{0,79}$/.test(k);
  const target = spec.target ?? (taskId || appId ? 'bound' : 'unknown');
  const result = (decision, reason, needs = []) => ({
    version: 1, decision, reason, target, trustMode, verified: false, network: false, writes: false, needs,
  });
  if (version !== 1) return result('unsupported','unsupported_version');
  if (!['classic', 'open-horizon'].includes(trustMode) ||
      [spec.trustMode, spec.trust_mode].some(mode => mode !== undefined && mode !== trustMode) ||
      ![localOnly,allowOnline].every(v => v === undefined || typeof v === 'boolean') ||
      (localOnly && allowOnline) || (execute !== undefined && typeof execute !== 'function') ||
      (namespace !== undefined && (typeof namespace !== 'string' || !/^[a-zA-Z0-9_.-]{1,96}$/.test(namespace))) ||
      (requires !== undefined && (!Array.isArray(requires) || !requires.every(valid))) ||
      !Array.isArray(provides) || !provides.every(valid) ||
      !handlers || typeof handlers !== 'object' || Array.isArray(handlers) ||
      Object.keys(handlers).some(k => !valid(k) || builtin.includes(k) || typeof handlers[k] !== 'function')) {
    return result('blocked','invalid_config');
  }
  const offered = new Set([...Object.keys(handlers), ...provides.filter(k => !builtin.includes(k))]);
  if (execute || provides.includes('execute')) offered.add('execute');
  const needs = [...new Set([...(requires ?? []), ...Object.keys(handlers),
    ...(namespace ? ['draft'] : []), ...(execute || taskId ? ['execute'] : []), ...(invitation ? ['preview'] : [])])];
  if (needs.some(k => !builtin.includes(k) && !offered.has(k))) return result('unsupported','unsupported_capability');
  if (!needs.length) return result('needs_context','describe_missing_capability');
  const sync = needs.includes('sync'), temporary = needs.includes('preview');
  const remote = needs.includes('execute') && !offered.has('execute');
  const done = (decision, reason) => ({
    ...result(decision, reason, needs),
    // Disclose the requirements of the proposed operation. The plan itself is inert.
    externalData: [...(temporary ? ['task-description'] : []), ...(temporary || remote ? ['task-input'] : []),
      ...(sync ? ['selected-save'] : [])],
    permissions: [...(temporary ? ['claim-invitation'] : []), ...(temporary || remote ? ['invoke'] : []),
      ...(sync ? ['keep'] : [])],
    onFailure: 'keep-input',
  });
  if (!remote && !sync && !temporary) return done('local','use_existing_code_or_portable_data');
  if (localOnly) return done('blocked','keep_input_on_device');
  if (sync && (target === 'file' || temporary)) return done('blocked','sync_requires_bound_origin');
  if (temporary && (appId || taskId || namespace || offered.has('execute'))) return done('blocked','ambiguous_target');
  if (!temporary && !['bound','native','web','file'].includes(target)) return done('needs_context','choose_delivery_before_setup');
  if (!allowOnline) return done('needs_consent','confirm_data_destination');
  if (temporary) return done('temporary','separate_invitation_and_budget');
  return done('hosted', sync && !remote ? 'save_only' : 'reuse_existing_task_or_attach');
}
// END use-plan

const publicCode = code => typeof code === 'string' && /^[a-z][a-z0-9_]{0,63}$/.test(code) ? code : 'request_failed';
const shellQuote = text => "'" + text.replaceAll("'", "'\\''") + "'";
const runtimes = ['node', 'openai', 'python', 'roblox', 'curl', 'http'];
const locations = { server: 'service', browser: 'web', 'public-http': 'public-keyless' };
// Accept the HTTP names for private and browser clients. Anonymous HTTP
// still needs the explicit --public-keyless or --where public-http opt-in.
const whereAliases = new Map([
  ['backend', 'server'], ['service', 'server'], ['bot', 'server'], ['cli', 'server'], ['roblox', 'server'],
  ['web', 'browser'], ['html', 'browser'], ['client', 'browser'],
]);
const modes = Object.values(locations);
const quickOptions = [...modes, 'where', 'call', 'target-runtime', 'stream-profile', 'trust-mode', 'no-smoke', 'name', 'task', 'labels'];
const doctorOptions = ['app-id', 'task-id', 'runtime-origin', 'assurance'];
const note = 'Meeting at eight.';

// Inspect known entry points one level down. Ignore symlinks and never upload files.
async function detectWorkspace() {
  const entries = await readdir('.', { withFileTypes: true });
  const names = entries.filter(e => e.isFile()).map(e => e.name);
  const dirs = new Set(entries.filter(e => e.isDirectory()).map(e => e.name));
  const has = pattern => names.some(name => pattern.test(name));
  async function contains(dir, file) {
    if (!dirs.has(dir)) return false;
    return (await lstat(join(dir, file)).catch(() => null))?.isFile();
  }
  if (has(/^project\.godot$/i) || dirs.has('Assets') || await contains('ProjectSettings', 'ProjectVersion.txt')) return 'game';
  if (has(/\.html$|^manifest\.json$|^(vite|next)\.config\./i)) return 'browser';
  for (const dir of ['www', 'public', 'dist', 'src']) {
    if (await contains(dir, 'index.html')) return 'browser';
  }
  const pkg = names.includes('package.json') && await readJson('package.json').catch(() => undefined);
  const frontend = ['next', 'vite', 'react-dom', 'vue', 'nuxt', 'svelte', '@angular/core', 'astro'];
  if (pkg?.browser || frontend.some(dep => Object.hasOwn(pkg?.dependencies ?? {}, dep) ||
      Object.hasOwn(pkg?.devDependencies ?? {}, dep))) return 'browser';
  if (has(/\.luau?$|^default\.project\.json$/i)) return 'roblox';
  if (has(/\.py$|^(pyproject\.toml|requirements\.txt)$/i)) return 'python';
  if (has(/^(go\.mod|Cargo\.toml)$/i)) return 'http';
  if (pkg) return 'node';
}

async function askQuickstart(task, where, call, detected) {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  try {
    task ??= (await rl.question('1/3 What task should AI perform? ')).trim();
    if (!task) throw new Error('Describe one task for AI to perform.');
    if (!where) {
      const web = detected === 'game' || (call ?? detected) === 'browser';
      const recommended = detected ? ' (recommended, detected)' : ' (recommended)';
      const answer = (await rl.question('2/3 Where does your program run?\n' +
        '  [1] Server / Backend / Bot / Roblox' + (web ? '' : recommended) + '\n' +
        '  [2] Browser / Webpage / Web Game' + (web ? recommended : '') + '\n' +
        '  [3] Public HTTP / Hardware (no secret, anyone can call)\n> ')).trim();
      where = ['server', 'browser', 'public-http'][Number(answer || (web ? 2 : 1)) - 1];
      if (!where) throw new Error('Choose 1, 2 or 3.');
    }
    if (!call && where === 'server') {
      const choices = ['node', 'openai', 'python', 'roblox', 'curl'];
      const suggested = detected === 'http' ? 'curl' : choices.includes(detected) ? detected : 'node';
      const answer = (await rl.question('3/3 How will you call it?\n' +
        '  [1] Node fetch  [2] OpenAI SDK  [3] Python  [4] Roblox Luau  [5] curl\n' +
        '  Press Enter for ' + (choices.indexOf(suggested) + 1) + ' > ')).trim();
      call = answer ? choices[Number(answer) - 1] : suggested;
      if (!call) throw new Error('Choose a number from 1 to 5.');
    }
    return { task, where, call };
  } finally { rl.close(); }
}

async function quickChoices() {
  const selected = modes.filter(m => values[m]);
  const location = whereAliases.get(values.where) ?? values.where;
  if (selected.length > 1 || (location !== undefined && !Object.hasOwn(locations, location)) ||
      (selected.length && location && locations[location] !== selected[0])) {
    throw problem('invalid_where', 'Choose one runtime.',
      'Use --where server for a backend or --where browser for a page. Choose --where public-http only if anyone may call the task.');
  }
  if (values.call !== undefined && values['target-runtime'] !== undefined && values.call !== values['target-runtime']) {
    throw new Error('Choose one way to call the task.');
  }
  let task = values.task ?? (values.labels !== undefined ? 'Classify the input.' : undefined);
  let where = location ?? Object.keys(locations).find(key => locations[key] === selected[0]);
  let call = values.call ?? values['target-runtime'] ?? (values.where === 'roblox' ? 'roblox' : undefined);
  const legacy = selected.length === 1 && values.where === undefined && values.call === undefined && values.labels === undefined;
  const detected = !where ? await detectWorkspace() : undefined;
  const client = detected === 'game' || detected === 'browser';
  if (detected === 'game') {
    console.error('Godot/Unity build detected. Defaulting to --where browser for web exports. ' +
      'For native builds choose --where public-http only if anyone may call the task. Never ship a Run Key.');
  }
  if (!legacy && tty && !values.json && (task === undefined || detected === 'game' || (!where && !call && !detected))) {
    ({ task, where, call } = await askQuickstart(task, where, call, detected));
  }
  if (!legacy && task === undefined) throw new Error('Describe the task with --task "Return one English label."');
  if (!where && client && call && call !== 'browser') {
    throw problem('invalid_call', 'A distributed client cannot keep a Run Key.',
      'Use --where browser for web exports, --where public-http for openly callable native tasks or --where server for a private backend.');
  }
  where ??= client || call === 'browser' ? 'browser' : 'server';
  call ??= where === 'browser' ? 'browser' : where === 'public-http' ? (legacy ? 'curl' : 'http') :
    detected && !client ? detected : 'node';
  const supported = where === 'browser' ? ['browser'] : where === 'server' ? runtimes :
    ['http', 'curl', 'node', 'python', 'roblox', 'browser'];
  if (!supported.includes(call)) {
    throw problem('invalid_call', 'This call is unavailable for the selected runtime.',
      'Choose --call ' + supported.join(' or --call ') + ' for --where ' + where + '.');
  }
  return { task, where, mode: locations[where], runtime: call, legacy };
}

function remedy(code, ctx) {
  switch (code) {
    case 'setup_conflict': return 'The saved task is unchanged. For a separate task, rerun ' +
      (values.state ? 'without --state and ' : '') + 'with a new --name.';
    case 'invalid_stream_profile': return 'Use --stream-profile strict for JSON, schema and vision tasks.';
    case 'label_mismatch': return 'Ask for one of the allowed labels in its exact case without explanation.';
    case 'invalid_output': return ctx.state.allowed_labels
      ? 'Require one of the allowed labels in its exact case, with no extra text. Ambiguous capitalization cannot select a label.'
      : 'Check the expected output format in the task instructions.';
    case 'invalid_slot_prompt': return taskHelp();
    case 'invalid_task_contract': case 'pass_through_task_rejected':
      return 'Describe one bounded task, for example --task "Summarize one note."';
    case 'run_key_required': case 'slot_denied': case 'policy_changed':
      return 'Check the task revision and issue a single-task key for the current version.';
    case 'key_not_saved': return 'Restore the local secret or review and revoke the undelivered key before retrying.';
    case 'run_key_browser_forbidden': return 'Keep the Run Key on the server. Run the task from your backend without a browser origin.';
    case 'bound_target_required': return 'Use a URL-bound project for Passkey saves. Keep the portable task for existing files.';
    case 'run_keys_disabled': return 'Run Keys are disabled on this server. Check with its operator before issuing another key.';
    case 'no_eligible_pool': case 'supply_unavailable': case 'platform_unavailable':
      return 'Use a local fallback. Check pool availability and the task supply scope before retrying.';
    case 'revision_quarantined': case 'app_quarantined':
      return 'Stop calls. Review the affected revision or hold in Developers. Only the operator can lift an operator hold.';
    case 'task_boundary_denied': case 'loop_interrupted':
      return 'Stop the loop and check the task instructions and event trigger before another run.';
    case 'connection_required': return 'Use O4O2.connect(taskId) or review the public policy with the owner.';
    default: return ctx.appId ? 'Check the task with ' + doctorCommand(ctx) : 'Check your options with 4o2 quickstart --help.';
  }
}

const powershellQuote = text => "'" + text.replaceAll("'", "''") + "'";

function stateOptions(path) {
  // Windows defaults to PowerShell, including on the next invocation.
  if (shell === 'cmd') return ' --shell cmd --state "' + path + '"';
  return ' --state ' + (shell === 'powershell' ? powershellQuote(path) : shellQuote(path));
}

function exportCommands(path) {
  return {
    posix: 'set +x\nexport RUN_KEY="$(cat ' + shellQuote(path) + ')"',
    powershell: '$env:RUN_KEY = (Get-Content -LiteralPath ' + powershellQuote(path) + ' -Raw).Trim()',
    cmd: 'set /p "RUN_KEY="<"' + path + '"',
  };
}

function cliCommand() {
  const bin = dirname(process.argv[1]);
  // The standalone installer places a launcher next to 4o2.mjs. An npx
  // invocation's temporary PATH will not be available in the next terminal.
  if (process.env.npm_command !== 'exec' && ['4o2', '4o2.mjs'].includes(basename(process.argv[1])) &&
      (process.env.PATH || '').split(delimiter).includes(bin) && existsSync(join(bin, '4o2'))) return '4o2';
  return (shell === 'cmd' ? 'npx.cmd' : 'npx') + ' --yes create-4o2@latest';
}

function doctorCommand(ctx) {
  return cliCommand() + ' doctor --app-id ' + ctx.appId + ' --task-id ' + ctx.taskId + stateOptions(ctx.path);
}

async function privateFile(path, checkMode = true) {
  const info = await lstat(path);
  if (!info.isFile() || (checkMode && process.platform !== 'win32' && (info.mode & 0o077))) {
    throw problem('unsafe_file', 'This credential file is not private.',
      'Use a private regular file with permissions 0600. Do not follow a symlink.');
  }
}

// Before the first reply both IDs are absent. After a successful setup they
// form one binding. A partial record must never look like a fresh registration.
function validQuickState(state) {
  if (!validState(state, state?.server) || typeof state.server !== 'string' ||
      (state.task !== undefined && (typeof state.task !== 'string' || !state.task.trim() || state.task.length > 4096)) ||
      (state.quickstart !== undefined && !modes.includes(state.quickstart))) return false;
  try {
    if (serverOrigin(state.server) !== state.server) return false;
    if (state.allowed_labels !== undefined) {
      if (!Array.isArray(state.allowed_labels)) return false;
      parseLabels(state.allowed_labels);
    }
  } catch { return false; }
  if (state.app_id === undefined && state.slot_id === undefined) {
    return state.run_keys === undefined && state.task === undefined && state.allowed_labels === undefined && state.revision === undefined;
  }
  if (!validId(state.app_id) || !validId(state.slot_id)) return false;
  const keys = state.run_keys;
  return keys === undefined || (record(keys) && Object.entries(keys).every(([appId, entries]) =>
    validId(appId) && record(entries) && Object.entries(entries).every(([kid, ref]) =>
      /^[0-9a-f]{32}$/.test(kid) && record(ref) && validId(ref.taskId))));
}

async function quickContext(mode, name, unnamedTask, labels) {
  const explicit = values.state && resolve(values.state);
  const existing = explicit && await readState(explicit);
  if (existing !== undefined && !validQuickState(existing)) throw damagedState();
  const address = values['base-url'] || values.server || process.env.O4O2_SERVER || existing?.server;
  const server = serverOrigin((address || 'https://4o2.org').replace(/\/v1\/?$/, ''));
  // Distinct instructions can share their opening words. Keep their private
  // state separate without storing the full instruction in the filename.
  const identity = createHash('sha256').update(JSON.stringify([server, process.cwd(), mode,
    unnamedTask ? { task: unnamedTask.trim(), labels } : name.toLowerCase()])).digest('hex').slice(0, 32);
  const path = explicit || join(configDir, 'quickstart-' + identity + '.json');
  if ([resolve('4o2.json'), resolve('4o2.public.json'), resolve('4o2.file.public.json')].includes(path)) {
    throw new Error('Keep private state separate from project files.');
  }
  let state = explicit ? existing : await readState(path);
  if (state === undefined) {
    state = await createFileOnce(path, { version: 1, server, project_dir: process.cwd(), name,
      quickstart: mode, owner_token: randomBytes(32).toString('base64url') }, 0o600);
  }
  if (!validQuickState(state)) throw damagedState();
  if (state.server !== server || (state.quickstart && state.quickstart !== mode)) {
    throw problem('state_mismatch', 'The private file belongs to a different runtime or server.',
      'Pass the original private file for this runtime and server with --state.');
  }
  credential = state.owner_token;
  return { server, state, path, appId: state.app_id, taskId: state.slot_id };
}

async function doctorContext() {
  const appId = values['app-id'], taskId = values['task-id'];
  if ((appId !== undefined && !validId(appId)) || (taskId !== undefined && !validId(taskId))) {
    throw new Error('Use the app and task IDs from quickstart.');
  }
  const address = values['base-url'] || values.server || process.env.O4O2_SERVER;
  const server = address && serverOrigin(address.replace(/\/v1\/?$/, ''));
  const paths = values.state ? [resolve(values.state)] : (await readdir(configDir).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return [];
  })).filter(file => file.endsWith('.json')).map(file => join(configDir, file));
  const matches = [];
  for (const path of paths) {
    const state = values.state ? await readState(path) : await readState(path).catch(() => undefined);
    if (!validQuickState(state) || !validId(state.app_id)) {
      if (values.state) throw damagedState();
      continue;
    }
    if ((server && state.server !== server) ||
        (appId && appId !== state.app_id) || (!values.state && !appId && (taskId ? taskId !== state.slot_id :
          state.project_dir !== process.cwd()))) continue;
    matches.push({ path, state, appId: state.app_id, taskId: taskId || state.slot_id, server: state.server });
  }
  if (!matches.length) {
    throw problem('state_not_found', 'No matching local project was found.',
      'Restore the matching private management backup and run doctor --state with its file path.');
  }
  if (matches.length !== 1 || !validId(matches[0].taskId)) {
    throw problem('choose_project', 'More than one local project matches.',
      'Run doctor --state with the private management file for the intended project.');
  }
  const ctx = matches[0];
  credential = ctx.state.owner_token;
  return ctx;
}

async function doctor() {
  checkOptions();
  const ctx = await doctorContext();
  const { appId, taskId, state } = ctx;
  const localService = state.quickstart === 'service' && taskId === state.slot_id;
  const runtime_origin = values['runtime-origin'] ?? (portableState(state) ? 'null' : undefined);
  const assurance = values.assurance ?? { service: 'service_run_key', 'public-keyless': 'public_keyless', web: 'device' }[state.quickstart];
  // A project-wide count includes other deployments. Check this machine's
  // key against the owner's metadata, without sending it or running inference.
  // URL-bound and file registrations have no /immune endpoint.
  const [listing, check, immune] = await Promise.all([
    localService ? request(ctx, appRoute(ctx, '/run-keys')) : null,
    request(ctx, appRoute(ctx, '/checkup'), 'POST', { slot_id: taskId, assurance, runtime_origin }),
    state.quickstart ? request(ctx, appRoute(ctx, '/immune')) : {},
  ]);
  const access = check.access || {};
  const task = immune.tasks?.find(t => t.taskId === taskId);
  const revision = task?.revision ?? check.revision;
  const quarantines = (immune.quarantinedRevisions ?? access.quarantinedRevisions ?? [])
    .filter(q => q.restoredAt == null && validId(q.taskId))
    .map(q => ({ taskId: q.taskId, version: q.version, reason: publicCode(q.reason) }));
  const hold = immune.appHold ?? access.appHold;
  const blockers = new Set((check.blockers ?? []).map(publicCode));
  if (hold?.active) blockers.add('app_quarantined');
  if (quarantines.some(q => q.taskId === taskId && q.version === revision)) blockers.add('revision_quarantined');
  let missing;
  if (listing && access.matchingRunKeys > 0) {
    const local = await savedServiceKey(ctx, listing.keys, revision, access.supplyScope);
    if (local.missing) {
      missing = keyRecovery(ctx, local.missing);
      blockers.add('key_not_saved');
    } else if (!local.kid) blockers.add('run_key_required');
  }
  const ready = check.ready === true && !blockers.size;
  const repair = localService && blockers.has('run_key_required') && !blockers.has('run_key_browser_forbidden') &&
    !blockers.has('run_keys_disabled') && !blockers.has('access_mode_denied');
  // This value goes into a copyable shell command. Never interpolate a
  // server's raw error message, callback, path or query.
  const denied = blockers.has('origin_denied');
  const expected = check.expectedOrigin;
  const recheck = denied ? expected : runtime_origin;
  const safeOrigin = typeof recheck === 'string' &&
    /^(?:null|https?:\/\/(?:[a-z0-9.-]+|\[::1\])(?::\d+)?|chrome-extension:\/\/[a-p]{32})$/i.test(recheck);
  const browserOptions = state.quickstart === 'service' ? '' :
    (safeOrigin ? ' --runtime-origin ' + recheck : '') + (values.assurance ? ' --assurance ' + values.assurance : '');
  const recheckCommand = doctorCommand(ctx) + browserOptions;
  const fixCommand = repair ? cliCommand() + ' quickstart --service' + stateOptions(ctx.path) + ' --no-smoke'
    : missing ? undefined : recheckCommand;
  const actions = [...blockers].map(code => {
    if (code === 'origin_denied' && expected === 'https://html-classic.itch.zone') {
      return 'Open the uploaded game on itch.io. Replace the sample --runtime-origin in the recheck with location.origin from inside the game frame.';
    }
    if (code === 'origin_denied') return safeOrigin
      ? 'Open the app at ' + expected + ' and recheck from that origin. The registration is unchanged.'
      : 'Use the registered app and its actual page origin.';
    if (code === 'key_not_saved' && missing) return missing;
    if (code === 'run_key_required' && repair) return 'Run the repair command to save a key for this task on this machine.';
    return remedy(code, ctx);
  });
  const result = { ok: ready, ready, appId, taskId, revision, accessMode: access.accessMode ?? immune.accessMode ?? 'legacy',
    policyMode: access.policyMode ?? immune.policyMode, streamProfile: task?.streamProfile ?? check.streamProfile ?? 'strict',
    runtimeOrigin: runtime_origin, assurance,
    supplyScope: access.supplyScope, eligiblePools: check.routing?.eligible_pool_count,
    activeRunKeys: access.activeRunKeys, matchingRunKeys: access.matchingRunKeys, quarantines,
    appHold: hold?.active ? { actor: hold.actor, reason: publicCode(hold.reason) } : null,
    blockers: [...blockers], actions, fixCommand, ...(missing && { recheckCommand }) };
  if (values.json) return printJson(result);
  console.log(redact([
    [ready ? 'Ready' : 'Blocked', result.accessMode, result.policyMode, result.streamProfile].filter(Boolean).join(' · '),
    'Task ' + taskId + (revision ? ' revision ' + revision : ''),
    runtime_origin && 'Runtime origin ' + runtime_origin,
    result.activeRunKeys !== undefined && 'Run Keys ' + result.activeRunKeys + ' active, ' + result.matchingRunKeys + ' matching across deployments',
    (result.supplyScope ? 'Supply ' + result.supplyScope + ' · ' : '') + result.eligiblePools + ' eligible pools',
    'Quarantines ' + (quarantines.map(q => q.taskId + ' v' + q.version + ' ' + q.reason).join(', ') || 'none'),
    'Blockers ' + (result.blockers.join(', ') || 'none'), ...result.actions,
    repair ? 'Repair with ' + fixCommand : (missing ? 'After restoring, recheck with ' : 'Recheck with ') + recheckCommand,
  ].filter(Boolean).join('\n')));
}

const keyPattern = /^4o2_run_([0-9a-f]{32})\.[0-9a-f]{64}$/;

function keyRecovery(ctx, kid) {
  return 'Restore the original Run Key file from a private backup to ' +
    join(dirname(ctx.path), 'run-keys', ctx.appId, kid) + ' with permissions 0600. No replacement was issued.';
}

async function savedServiceKey(ctx, listing, revision, scope, maxTier) {
  const { appId, taskId, state } = ctx;
  const keys = state.run_keys?.[appId] ?? {};
  let missing;
  for (const key of listing) {
    if (key.status !== 'active' || key.allowedTasks?.length !== 1 || key.allowedTasks[0] !== taskId ||
        key.supplyScope !== scope || (maxTier && key.maxTier !== maxTier) ||
        (revision !== undefined && key.taskVersions?.[taskId] !== revision) ||
        !/^[0-9a-f]{32}$/.test(key.kid)) continue;
    const quick = key.label?.startsWith('quickstart-');
    const pending = state.pending_mint === 'quickstart' ? quick : state.pending_mint && key.label === state.pending_mint;
    // A partial backup can lose the index while the private file survives.
    // Only reconcile a quickstart-issued key or a previously recorded key.
    if (!keys[key.kid] && !pending && !quick) continue;
    // Derive the path from validated IDs. Never open an arbitrary filename
    // supplied by a private backup or the key listing.
    const path = join(dirname(ctx.path), 'run-keys', appId, key.kid);
    try {
      await privateFile(path);
      const secret = (await readFile(path, 'utf8')).trim();
      if (keyPattern.exec(secret)?.[1] === key.kid) return { kid: key.kid, secret };
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    missing ??= key.kid;
  }
  return { missing };
}

// The private management file contains only key references. The separate 0600
// secret can be imported into a host without granting app administration.
async function serviceSecret(ctx, app, issued, confirmed) {
  const { appId, taskId, state } = ctx;
  const root = join(dirname(ctx.path), 'run-keys', appId);
  const route = appRoute(ctx, '/run-keys');
  const scope = app.supplyScope ?? 'shared_cyclic_only';
  const maxTier = app.tier === 't2-core' ? 't2' : 't1';
  const missing = id => problem('key_not_saved', 'A Run Key may already exist for this task.',
    id ? keyRecovery(ctx, id) : remedy('key_not_saved', ctx), { appId, taskId, recheckCommand: doctorCommand(ctx) });
  let kid, secret;
  const keys = state.run_keys?.[appId] ?? {};
  if (!issued && (app.status === 'ready' || state.pending_mint || Object.keys(keys).length)) {
    const listing = await request(ctx, route);
    const local = await savedServiceKey(ctx, listing.keys, app.revision, scope, maxTier);
    if (local.missing) throw missing(local.missing);
    ({ kid, secret } = local);
  }
  if (!kid) {
    await mkdir(root, { recursive: true, mode: 0o700 });
    let minted = app;
    if (!issued) {
      const label = 'quickstart-' + randomUUID();
      // Persist a reconciliation marker before the non-idempotent mint. A lost
      // response must never trigger a blind second key on the next invocation.
      await saveState(ctx, { pending_mint: label });
      minted = await request(ctx, route, 'POST', { allowedTasks: [taskId], supplyScope: scope, maxTier, label });
    }
    if (!minted.kid || typeof minted.runKey !== 'string' || keyPattern.exec(minted.runKey)?.[1] !== minted.kid) throw missing();
    kid = minted.kid;
    secret = minted.runKey;
    try {
      await writeFile(join(root, kid), secret + '\n', { flag: 'wx', mode: 0o600 });
    } catch { throw missing(); }
  }
  const secretLocation = join(root, kid);
  await saveState(ctx, { ...confirmed, pending_mint: undefined, run_keys: { ...state.run_keys, [appId]: {
    ...keys, [kid]: { taskId, revision: app.revision, supplyScope: scope, maxTier, secretLocation },
  } } });
  return { kid, secret, secretLocation };
}

function parseLabels(value) {
  if (value === undefined) return;
  const items = typeof value === 'string' ? value.split(',') : value;
  const labels = Array.isArray(items) ? items.map(label => typeof label === 'string' ? label.trim() : '') : [];
  const invalid = hint => problem('invalid_labels', 'Invalid --labels list.', hint);
  if (!labels.length || labels.length > 32) throw invalid('Use --labels with 1–32 choices separated by commas.');
  for (const [i, label] of labels.entries()) {
    if (!label || !label.isWellFormed() || /[\r\n\v\f\u0085\u2028\u2029]/u.test(label)) {
      throw invalid('Replace label ' + (i + 1) + ' with a non-empty single line.');
    }
    const previous = labels.indexOf(label);
    if (previous !== i) throw invalid('Remove duplicate label ' + (i + 1) + '. It matches label ' + (previous + 1) + ' after trimming.');
  }
  const sizes = labels.map(label => Buffer.byteLength(label));
  if (sizes.some(size => size > 64) || sizes.reduce((sum, size) => sum + size, 0) > 1024) {
    throw invalid('Use at most 64 UTF-8 bytes per label and 1024 bytes in total with --labels.');
  }
  return labels;
}

const labelInstruction = labels => '\nReturn exactly one label from ' + JSON.stringify(labels) + ' and nothing else.';
const taskHelp = () => 'Use --task with one bounded instruction, e.g. --task "Summarize one note." Maximum 4096 characters.' +
  (values['trust-mode'] === 'classic' ? ' Shared tasks need 4 non-whitespace characters if they contain CJK text, 8 otherwise.' : '');

function labelTask(instruction, labels) {
  if (!labels) return instruction;
  // Let the server screen short prompts as submitted, before adding the
  // compatibility suffix for servers that do not yet accept labels.
  const minimum = /[\p{Unified_Ideograph}\u3040-\u30ff\uf900-\ufaff\uac00-\ud7af]/u.test(instruction) ? 4 : 8;
  if ([...instruction.replace(/\s/gu, '')].length < minimum) return instruction;
  const listed = labels.every(label => {
    const literal = label.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    return new RegExp('(?:^|[^\\p{L}\\p{N}_])' + literal + '(?=$|[^\\p{L}\\p{N}_])', 'u').test(instruction);
  });
  return listed ? instruction : instruction.trim() + labelInstruction(labels);
}

// Also embedded in the JavaScript examples. Never search for a label inside a sentence.
function matchLabel(text, labels) {
  if (typeof text !== 'string') return;
  let value = text.trim();
  if (!value || /[\r\n\v\f\u0085\u2028\u2029]/u.test(value)) return;
  if (labels.includes(value)) return value;
  const period = value.endsWith('.');
  if (period) value = value.slice(0, -1).trimEnd();
  if (value.length >= 2 && (value[0] === '"' || value[0] === "'") && value.at(-1) === value[0]) {
    value = value.slice(1, -1).trim();
    if (!period && value.endsWith('.') && !labels.includes(value)) value = value.slice(0, -1).trimEnd();
  }
  if (labels.includes(value)) return value;
  const matches = labels.filter(label => label.toLowerCase() === value.toLowerCase());
  if (matches.length === 1) return matches[0];
}

function jsOutput(expression, labels) {
  if (!labels) return 'console.log(' + expression + ')';
  return [
    matchLabel.toString(),
    'const label = matchLabel(' + expression + ', ' + JSON.stringify(labels).replaceAll('<', '\\u003c') + ')',
    'if (!label) throw Error("label_mismatch")',
    'console.log(label)',
  ].join('\n');
}

function pythonOutput(expression, labels) {
  if (!labels) return 'print(' + expression + ')';
  return [
    'labels = ' + JSON.stringify(labels),
    'label = (' + expression + ' or "").strip()',
    'if label not in labels: raise ValueError("label_mismatch")',
    'print(label)',
  ].join('\n');
}

function httpRecipe(run, body, anonymous, labels) {
  if (shell === 'powershell') return [
    '$reply = Invoke-RestMethod -Method Post -Uri ' + powershellQuote(run) + ' -TimeoutSec 25' +
      (anonymous ? '' : ' -Headers @{ Authorization = "Bearer $env:RUN_KEY" }') +
      " -ContentType 'application/json' -Body " + powershellQuote(body),
    ...(labels ? [
      '$labels = @(' + labels.map(powershellQuote).join(', ') + ')',
      'if ($labels -cnotcontains $reply.outputText.Trim()) { throw "label_mismatch" }',
    ] : []),
    '$reply.outputText',
  ].join('\n');
  const cmd = shell === 'cmd';
  const curl = (cmd ? 'curl.exe' : 'curl') + ' -q -sS --fail-with-body --max-time 25 -X POST ' + (anonymous ? '' : '-H @- ');
  // Send the header on stdin so the key stays out of curl's command line.
  const request = cmd
    ? (anonymous ? '' : 'node -e "process.stdout.write(\'Authorization: Bearer \'+process.env.RUN_KEY)" | ') +
      curl + '-H "Content-Type: application/json" --data "' + body.replaceAll('"', '\\"') + '" "' + run + '"'
    : [
      ...(anonymous ? [] : ['set +x', 'printf \'Authorization: Bearer %s\\n\' "$RUN_KEY" |']),
      curl + '\\',
      "  -H 'Content-Type: application/json' \\",
      '  --data ' + shellQuote(body) + ' ' + shellQuote(run),
    ].join('\n');
  if (!labels) return request;
  const list = JSON.stringify(labels).replace(/[&|<>^()%!]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  const check = "const label=JSON.parse(require('node:fs').readFileSync(0,'utf8')).outputText.trim(); " +
    "if (" + list + ".includes(label) === false) throw Error('label_mismatch'); console.log(label)";
  return request + ' | node -e ' + (cmd ? '"' + check.replaceAll('"', '\\"') + '"' : shellQuote(check));
}

function recipe(runtime, server, taskId, anonymous, labels) {
  const run = server + '/v1/run';
  const body = JSON.stringify({ taskId, input: note });
  if (runtime === 'browser' && !anonymous) {
    const options = server === 'https://4o2.org' ? JSON.stringify(taskId) : JSON.stringify({ taskId, authOrigin: server });
    return 'const ai = O4O2.connect(' + options + ')\n' + jsOutput('(await ai.run("' + note + '")).outputText', labels);
  }
  if (runtime === 'roblox') return [
    'local h = game:GetService("HttpService")',
    'local ok, answer = pcall(function()',
    '    local res = h:RequestAsync({Url="' + run + '", Method="POST", Headers={' +
      (anonymous ? '' : 'Authorization=h:GetSecret("FOUR_O_TWO_RUN"):AddPrefix("Bearer "), ') +
      '["Content-Type"]="application/json"}, Body=h:JSONEncode({taskId="' + taskId + '", input="' + note + '"})})',
    '    if res.Success then return h:JSONDecode(res.Body).outputText end end)',
    ...(labels ? [
      'local labels = {' + labels.map(label => JSON.stringify(label)).join(', ') + '}',
      'if ok and not table.find(labels, answer) then error("label_mismatch") end',
    ] : []),
    'if ok and answer then print(answer) else warn("4O2 unavailable") end',
  ].join('\n');
  if (runtime === 'openai') return [
    'import os',
    'from openai import OpenAI',
    'client = OpenAI(base_url="' + server + '/v1", api_key=os.environ["RUN_KEY"], max_retries=0, timeout=25)',
    'res = client.chat.completions.create(model="' + taskId + '", messages=[{"role":"user","content":"' + note + '"}])',
    pythonOutput('res.choices[0].message.content', labels),
  ].join('\n');
  if (runtime === 'python') return [
    'import json, os, urllib.request as http',
    'body = json.dumps(dict(taskId="' + taskId + '", input="' + note + '")).encode()',
    'headers = {' + (anonymous ? '' : '"Authorization": "Bearer " + os.environ["RUN_KEY"], ') + '"Content-Type": "application/json"}',
    'with http.urlopen(http.Request("' + run + '", body, headers), timeout=25) as res:',
    '    ' + pythonOutput('json.load(res)["outputText"]', labels).replaceAll('\n', '\n    '),
  ].join('\n');
  if (runtime === 'node' || runtime === 'browser') return [
    'const body = JSON.stringify(' + body + ')',
    'const headers = {' + (anonymous ? '' : 'Authorization:"Bearer "+process.env.RUN_KEY,') + '"Content-Type":"application/json"}',
    'const res = await fetch("' + run + '",{method:"POST",headers,body,signal:AbortSignal.timeout(25000)})',
    'if (!res.ok) throw Error((await res.json()).error)',
    jsOutput('(await res.json()).outputText', labels),
  ].join('\n');
  return httpRecipe(run, body, anonymous, labels);
}

// Read durations only. Timing descriptions and model replies may contain
// arbitrary text, including credentials echoed by a misconfigured server.
function smokeTimings(headers) {
  const timing = {};
  const add = (name, value) => {
    if (/^[a-z][a-z0-9_-]{0,23}$/i.test(name) && /^\d{1,9}(\.\d+)?$/.test(String(value))) timing[name] = Number(value);
  };
  for (const item of (headers.get('Server-Timing') || '').split(',')) {
    const [name, ...params] = item.trim().split(';');
    const duration = params.find(p => p.trim().startsWith('dur='));
    if (duration) add(name.trim(), duration.split('=')[1].trim());
  }
  const raw = headers.get('X-4O2-Timing-Ms');
  if (raw) {
    let durations;
    try { durations = JSON.parse(raw); } catch { /* also accept name=value pairs */ }
    if (record(durations)) for (const [name, value] of Object.entries(durations)) add(name, value);
    else if (typeof durations === 'number') add('total', durations);
    else for (const part of raw.split(/[,;]/)) {
      const [name, value] = part.split(/[:=]/);
      add(name.trim(), value?.trim());
    }
  }
  return Object.keys(timing).length ? timing : undefined;
}

async function smoke(ctx, secret, labels) {
  const operationId = randomUUID();
  try {
    const res = await fetch(ctx.server + '/v1/run', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(25000),
      headers: { 'content-type': 'application/json', 'X-4O2-Timing': '1', ...(secret && { authorization: 'Bearer ' + secret }) },
      body: JSON.stringify({ taskId: ctx.taskId, input: note, operationId }) });
    const reply = await res.json();
    const receiptId = res.headers.get('X-Receipt-Id') ?? reply.receiptId;
    let error;
    if (reply.neutralFallback) error = 'neutral_fallback';
    else if (!res.ok) error = publicCode(reply.error);
    else if (labels && !matchLabel(reply.outputText, labels)) error = 'label_mismatch';
    else if (typeof reply.outputText !== 'string') error = publicCode(reply.error);
    return { ok: !error, operationId, status: res.status, timingMs: smokeTimings(res.headers),
      ...(validId(receiptId) && { receiptId }), error, ...(error === 'label_mismatch' && { reason: error }) };
  } catch {
    return { ok: false, operationId, error: 'verification_unknown' };
  }
}

// Match the HTTP default so setup can recover by name after a dropped reply.
function taskName(task) {
  const words = task.normalize('NFKC').match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu) ?? [];
  const title = words.slice(0, 3).map(word => word.replace(/^[a-z]/u, c => c.toUpperCase())).join(' ');
  return [...title].slice(0, 64).join('').trim() || 'AI Task';
}

async function quickstart() {
  const requestedLabels = parseLabels(values.labels);
  const { task: instruction, where, mode, runtime, legacy } = await quickChoices();
  const task = labelTask(instruction, requestedLabels);
  const service = mode === 'service', anonymous = mode === 'public-keyless';
  let streamProfile = values['stream-profile'];
  if (streamProfile !== undefined && !['strict', 'progressive_prefix'].includes(streamProfile)) throw new Error('Invalid --stream-profile.');
  if (requestedLabels && streamProfile) streamProfile = 'strict';
  const name = (values.name ?? (legacy ? basename(process.cwd()) || 'My App' : taskName(task))).trim().slice(0, 128);
  if (!name) throw problem('invalid_name', 'Empty project name.', 'Use --name with a non-empty project name.');
  if (task !== undefined && (!task.trim() || task.length > 4096)) throw problem('invalid_slot_prompt', 'Invalid task.', taskHelp());
  const ctx = await quickContext(mode, name, !legacy && values.name === undefined ? task : undefined, requestedLabels);
  const accessMode = service ? 'service_only' : 'public_task';
  const first = !legacy && !ctx.appId && !ctx.state.pending_mint;
  let app;
  if (first) {
    // Save the owner and mark issuance before sending. If the connection drops,
    // the next invocation reconciles the owned task instead of minting twice.
    if (service) await saveState(ctx, { pending_mint: 'quickstart' });
    try {
      app = await request(ctx, '/v1/dev/quickstart', 'POST', { task, where, call: runtime, labels: requestedLabels, trustMode: values['trust-mode'],
        ...(values.name !== undefined && { name }), ...(streamProfile && { stream: streamProfile === 'progressive_prefix' }) });
    } catch (error) {
      // A rejection is definitive. Leave the marker intact for an ambiguous
      // network/server failure, including an unreadable success response.
      if (service && error.status >= 400 && error.status < 500) await saveState(ctx, { pending_mint: undefined });
      throw error;
    }
    if (app?.ok !== true || app.where !== where || !validId(app.appId) || !validId(app.taskId) ||
        (!service && (app.runKey !== undefined || app.kid !== undefined))) {
      throw new Error('The server did not confirm your task. Check the server address and retry.');
    }
    ctx.appId = app.appId;
  } else {
    // Compatibility and recovery use the non-issuing setup route, then inspect
    // existing keys before deciding whether an additional one is needed.
    const resume = profile => request(ctx, '/v1/dev/apps/setup', 'POST', {
      name: values.name === undefined && ctx.state.name || name, accessMode, policyMode: 'abundance',
      task: task ?? (ctx.appId ? undefined : defaultTask), streamProfile: profile, app_id: ctx.appId,
      slot_id: ctx.taskId, labels: requestedLabels, trustMode: values['trust-mode'],
      ...(anonymous && { publicKeyless: { enabled: true } }),
    });
    let profile = streamProfile;
    try {
      app = await resume(profile);
    } catch (error) {
      // Quickstart buffers tasks that ask for JSON even with stream:true.
      if (legacy || profile !== 'progressive_prefix' || error.code !== 'invalid_stream_profile') throw error;
      profile = 'strict';
      app = await resume(profile);
    }
    const id = app.taskId ?? app.slot_id;
    if (!validId(app.app_id) || !validId(id) || (app.slot_id !== undefined && app.slot_id !== id) ||
        (ctx.appId && ctx.appId !== app.app_id) || (ctx.taskId && ctx.taskId !== id) ||
        app.policyMode !== 'abundance' || app.accessMode !== accessMode ||
        (profile && profile !== (app.streamProfile ?? 'strict'))) {
      throw new Error('Setup did not confirm the requested app, task and policy. Check --state and the server version.');
    }
    ctx.appId = app.app_id;
  }
  const taskId = app.taskId ?? app.slot_id;
  ctx.taskId = taskId;
  // A successful resume alone does not confirm the server's output contract.
  // Preserve any one-time key even if a first response lacks confirmation.
  if (requestedLabels && !ctx.clientLabelsOnly && JSON.stringify(app.labels) !== JSON.stringify(requestedLabels)) {
    if (first) {
      await saveState(ctx, { app_id: ctx.appId, slot_id: taskId });
      if (service) await serviceSecret(ctx, app, true);
    }
    throw problem('labels_unconfirmed', 'The server did not confirm the requested labels.',
      'Check the saved task and server version. Rerunning setup does not change an existing task.');
  }
  const labels = ctx.clientLabelsOnly ? requestedLabels : parseLabels(app.labels ?? undefined);
  // Keep the confirmed prompt in the private project record for offline export.
  // Key repair can resume a task without resending its instructions.
  const confirmed = { app_id: ctx.appId, slot_id: taskId, quickstart: mode, revision: app.revision,
    task: task?.trim() ?? ctx.state.task ?? (ctx.state.app_id ? undefined : defaultTask),
    streamProfile: app.streamProfile ?? streamProfile ?? ctx.state.streamProfile,
    allowed_labels: ctx.clientLabelsOnly ? undefined : labels };
  // Record a new binding immediately. On resume, commit refreshed metadata
  // only after locating the existing secret or safely saving its replacement.
  if (!service || !ctx.state.app_id) await saveState(ctx, confirmed);
  const key = service ? await serviceSecret(ctx, app, first, confirmed) : undefined;
  const verification = mode === 'web' || values['no-smoke']
    ? { skipped: true, reason: mode === 'web' ? 'verify_in_browser' : 'no_smoke' } : await smoke(ctx, key?.secret, labels);
  const ok = verification.ok !== false;
  const snippet = recipe(runtime, ctx.server, taskId, anonymous, labels);
  const warning = [
    anonymous && 'Keyless public HTTP. Anyone can call this task and consume its available capacity.',
    ctx.clientLabelsOnly && 'This server rejected --labels. Only the example and CLI check labels locally.',
  ].filter(Boolean).join(' ') || undefined;
  const shellCommands = key && exportCommands(key.secretLocation);
  // Describe the generated recipe. Progressive delivery is opt-in per Chat
  // request, even when the registered revision permits it.
  const sampling = ['temperature', 'top_p', 'presence_penalty', 'frequency_penalty'];
  const allowedParams = runtime === 'openai'
    ? ['model', 'messages', 'user', 'n', 'store', 'tools', 'stream', 'stream_options',
      'max_tokens', 'max_completion_tokens', ...sampling]
    : ['taskId', 'input', ...(service ? ['endUser'] : []), ...(mode === 'web' ? [] : ['operationId'])];
  const result = { ok, appId: ctx.appId, taskId, where, call: runtime, runtime, labels, requiresSecret: service, warning,
    ...(legacy && { accessMode, policyMode: app.policyMode, revision: app.revision, streamProfile: app.streamProfile ?? 'strict' }),
    delivery: 'buffered', allowedParams, ...(runtime === 'openai' && { ignoredParams: sampling }),
    checkupUrl: ctx.server + appRoute(ctx, '/checkup'), doctorUrl: ctx.server + appRoute(ctx, '/immune'), doctor: doctorCommand(ctx),
    ...(key && { kid: key.kid, secretLocation: key.secretLocation, secretName: runtime === 'roblox' ? 'FOUR_O_TWO_RUN' : 'RUN_KEY',
      shellCommands, exportCommand: shellCommands[shell] }),
    ...(mode === 'web' && { sdk: ctx.server + '/v1/4o2.js' }), smoke: verification, snippet,
    ...(!ok && { hint: remedy(verification.error, ctx) }) };
  if (!ok) process.exitCode = 1;
  if (values.json) return printJson(result);
  const times = verification.timingMs && Object.entries(verification.timingMs).map(([phase, ms]) => phase + ' ' + ms + ' ms').join(' · ');
  console.log(redact([
    warning, legacy && 'Task ' + taskId + ' · ' + accessMode + ' · abundance · ' + result.streamProfile,
    legacy && key && 'Run Key saved privately at ' + key.secretLocation,
    runtime === 'roblox' ? service
      ? 'Enable HTTP and import ' + key.secretLocation + ' as the server secret FOUR_O_TWO_RUN restricted to ' + new URL(ctx.server).hostname + '.'
      : 'Enable HTTP requests in Roblox. No secret is needed.' : result.exportCommand,
    result.sdk && 'Load ' + result.sdk + ' first and run in a browser module.',
    mode === 'web' && 'Task registered. Not yet tested in the target browser. Run it from the final page or file.',
    mode !== 'web' && verification.skipped && 'Verification skipped (' + verification.reason + ')',
    legacy && verification.ok && 'Verified ' + (verification.receiptId ?? ''),
    !ok && 'Verification failed (' + verification.error + '). ' + result.hint,
    times, (legacy || process.env.npm_command === 'exec' || ['setup.mjs', 'create-4o2'].includes(basename(process.argv[1]))) && result.doctor,
    '\n' + snippet,
  ].filter(Boolean).join('\n')));
}

// Offline commands never enter discover() or contact a management endpoint.
const providers = {
  groq: ['https://api.groq.com/openai/v1', 'openai/gpt-oss-20b'],
  openai: ['https://api.openai.com/v1', 'gpt-4o-mini'],
  openrouter: ['https://openrouter.ai/api/v1', 'openai/gpt-4o-mini'],
  custom: ['', ''],
};
const taskPrompt = spec => spec?.task ?? spec?.system_prompt ?? spec?.systemPrompt;
const hasPrompt = spec => typeof taskPrompt(spec) === 'string' && !!taskPrompt(spec).trim();

function projectTasks(manifest, ids) {
  const tasks = manifest.tasks ?? { default: manifest };
  if (!record(tasks) || !Object.keys(tasks).length) throw new Error('Check the tasks object in 4o2.json.');
  return Object.entries(tasks).map(([alias, spec], index) => {
    if (!record(spec)) throw new Error('Check the task objects in 4o2.json.');
    const id = (Object.hasOwn(ids.slots ?? {}, alias) ? ids.slots[alias] : undefined) ??
      spec.slot_id ?? spec.taskId ?? (index === 0 && !ids.slots ? ids.slot_id : undefined);
    return { alias, id, spec };
  });
}

// BEGIN portable-output
// Embedded by sync-use-plan.mjs. The generated Worker also runs this function without imports.
function portableOutput() {
  const groundingKeys = ["x-4o2-grounding", "x-4o2-unique-by", "x-4o2-index-of", "x-4o2-max-input-lines"];
  const sizes = ["minLength", "maxLength", "minItems", "maxItems", "minProperties", "maxProperties"];
  const bounds = ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum"];
  const schemaKeys = new Set([...groundingKeys, ...sizes, ...bounds, "type", "properties", "required", "additionalProperties",
    "enum", "items", "const", "pattern", "title", "description", "default", "examples", "$comment", "$schema"]);
  function jsonEqual(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && jsonEqual(a[k], b[k]));
  }

  // Check even optional branches before exporting a task or contacting a model.
  function schemaIssue(schema, depth = 0) {
    if (depth > 32) return "nesting depth";
    if (typeof schema === "boolean") return;
    if (!schema || Array.isArray(schema) || typeof schema !== "object") return "schema";
    for (const k of Object.keys(schema)) if (!schemaKeys.has(k)) return k || "unknown keyword";
    if (schema.$schema !== undefined && !["https://json-schema.org/draft/2020-12/schema",
      "https://json-schema.org/draft/2019-09/schema", "http://json-schema.org/draft-07/schema#"].includes(schema.$schema)) return "$schema";
    if (schema.type !== undefined) {
      const types = Array.isArray(schema.type) ? schema.type : [schema.type];
      if (!types.length || new Set(types).size !== types.length ||
          !types.every(t => ["null", "boolean", "integer", "number", "string", "array", "object"].includes(t))) return "type";
    }
    const required = schema.required;
    if (required !== undefined && (!Array.isArray(required) || new Set(required).size !== required.length ||
        !required.every(k => typeof k === "string"))) return "required";
    if (schema.enum !== undefined && (!Array.isArray(schema.enum) || !schema.enum.length)) return "enum";
    for (const k of sizes) if (schema[k] !== undefined && (!Number.isSafeInteger(schema[k]) || schema[k] < 0)) return k;
    for (const k of bounds) if (schema[k] !== undefined && !Number.isFinite(schema[k])) return k;
    if (schema.pattern !== undefined) {
      if (typeof schema.pattern !== "string") return "pattern";
      try { new RegExp(schema.pattern, "u"); } catch { return "pattern"; }
    }
    const mode = schema["x-4o2-grounding"], key = schema["x-4o2-unique-by"];
    if (mode !== undefined && mode !== "input_substring" && mode !== "input_casefold" ||
        key !== undefined && (typeof key !== "string" || !key.length) ||
        schema["x-4o2-index-of"] !== undefined && schema["x-4o2-index-of"] !== "input_lines" ||
        schema["x-4o2-max-input-lines"] !== undefined && schema["x-4o2-max-input-lines"] !== true) return "grounding";
    const props = schema.properties;
    if (props !== undefined && (!props || Array.isArray(props) || typeof props !== "object")) return "properties";
    const children = Object.values(props ?? {});
    for (const k of ["items", "additionalProperties"]) if (schema[k] !== undefined) children.push(schema[k]);
    for (const child of children) {
      const issue = schemaIssue(child, depth + 1);
      if (issue) return issue;
    }
  }

  function localModelSchema(schema) {
    if (typeof schema === "boolean") return schema;
    const copy = { ...schema };
    for (const key of groundingKeys) delete copy[key];
    if (copy.properties) copy.properties = Object.fromEntries(Object.entries(copy.properties)
      .map(([key, rule]) => [key, localModelSchema(rule)]));
    if (copy.items) copy.items = localModelSchema(copy.items);
    if (copy.additionalProperties) copy.additionalProperties = localModelSchema(copy.additionalProperties);
    return copy;
  }

  const normalizeSpan = text => text.trim().replace(/\s+/gu, " ");
  const foldCase = text => text.toLowerCase().replace(/[^\u0131]+/gu, part => part.toUpperCase());
  function matchesSchema(schema, value, input) {
    if (typeof schema === "boolean") return schema;
    const type = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    const mode = schema["x-4o2-grounding"], key = schema["x-4o2-unique-by"];
    if (mode) {
      const span = type === "string" && normalizeSpan(value);
      const folded = mode === "input_casefold";
      const needle = folded && span ? foldCase(span) : span;
      if (!needle || !(folded ? input.folded : input.text).some(part => part.includes(needle))) return false;
    }
    if (schema["x-4o2-index-of"] || schema["x-4o2-max-input-lines"]) {
      if (!Number.isInteger(value) || value < 0 || value >= input.lines) return false;
    }
    if (key) {
      if (type !== "array") return false;
      const seen = new Set(), objects = [];
      for (const row of value) {
        if (!row || typeof row !== "object" || Array.isArray(row) || !Object.hasOwn(row, key)) return false;
        const id = row[key];
        if (id !== null && typeof id === "object") {
          if (objects.some(previous => jsonEqual(previous, id))) return false;
          objects.push(id);
        } else {
          if (seen.has(id)) return false;
          seen.add(id);
        }
      }
    }
    if (schema.type !== undefined) {
      const types = Array.isArray(schema.type) ? schema.type : [schema.type];
      if (!types.includes(type) && !(types.includes("integer") && Number.isInteger(value))) return false;
    }
    if (schema.enum && !schema.enum.some(item => jsonEqual(item, value))) return false;
    if (Object.hasOwn(schema, "const") && !jsonEqual(schema.const, value)) return false;
    if (type === "string") {
      const length = [...value].length;
      return !(length < schema.minLength || length > schema.maxLength) &&
        (schema.pattern === undefined || new RegExp(schema.pattern, "u").test(value));
    }
    if (type === "number") return Number.isFinite(value) && !(value < schema.minimum || value > schema.maximum ||
      value <= schema.exclusiveMinimum || value >= schema.exclusiveMaximum);
    if (type === "array") return !(value.length < schema.minItems || value.length > schema.maxItems) &&
      (schema.items === undefined || value.every(item => matchesSchema(schema.items, item, input)));
    if (type !== "object") return true;
    if (schema.required?.some(key => !Object.hasOwn(value, key))) return false;
    const keys = Object.keys(value);
    if (keys.length < schema.minProperties || keys.length > schema.maxProperties) return false;
    return keys.every(key => {
      const rule = Object.hasOwn(schema.properties ?? {}, key) ? schema.properties[key] : schema.additionalProperties;
      return rule === undefined || matchesSchema(rule, value[key], input);
    });
  }

  // Keep these rules identical to gateway/output.ts, including literal dotted labels.
  const lineBreak = /[\r\n\v\f\u0085\u2028\u2029]/u;
  function normalizeLabel(raw, labels) {
    let text = raw.trim();
    if (!text || lineBreak.test(text)) return null;
    if (labels.includes(text)) return text;
    for (const wrapper of ['"', "'", "`", "**"]) {
      if (text.startsWith(wrapper) && text.endsWith(wrapper)) {
        text = text.slice(wrapper.length, -wrapper.length).trim();
        break;
      }
    }
    if (text.endsWith(".") && !labels.some(label => label.endsWith("."))) text = text.slice(0, -1);
    if (labels.includes(text)) return text;
    const lower = text.toLowerCase();
    const matches = labels.filter(label => label.toLowerCase() === lower);
    return matches.length === 1 ? matches[0] : null;
  }

  function cleanJson(rawText) {
    const fence = /^```(?:json|application\/json)?[ \t]*\r?\n([\s\S]*?)\r?\n?```$/iu.exec(rawText.trim());
    return fence ? fence[1].trim() : rawText;
  }

  function validateOutput({ kind, labels, schema }, rawText, input) {
    if (typeof rawText !== "string" || !rawText.trim()) return null;
    if (kind === "labels") {
      const label = normalizeLabel(rawText, labels);
      return label === null ? null : { outputText: label, outputLabel: label };
    }
    if (kind === "text") return { outputText: rawText };
    const outputText = cleanJson(rawText);
    try {
      const outputJson = JSON.parse(outputText);
      if (kind === "json_schema") {
        const parts = typeof input === "string" ? [input] : input;
        const text = parts.map(normalizeSpan);
        const lines = parts.reduce((count, part) => {
          const rows = part.split(/\r\n|[\r\n\u2028\u2029]/u);
          return count + rows.length - Number(!rows.at(-1));
        }, 0);
        if (!matchesSchema(schema, outputJson, { text, folded: text.map(foldCase), lines })) return null;
      }
      return { outputText, outputJson };
    } catch { return null; }
  }

  return { jsonEqual, lineBreak, schemaIssue, localModelSchema, normalizeLabel, cleanJson, validateOutput };
}
// END portable-output

// Always disclose the platform boundary, even for older records that only
// retained a prompt. Mark specific dependencies on the task when known.
const wiringChecks = {
  streaming: s => s.stream || s.streaming || (s.streamProfile ?? s.stream_profile) === 'progressive_prefix',
  'delegate()': s => s.delegate || s.delegation,
  'device pairing': s => s.devicePairing || s.companion || s['device-pairing'],
  'cloud saves': s => s.cloudSaves || s.save || s.sync || s['cloud-saves'],
  passkeys: s => s.assurance === 'passkey' || s.passkeys,
  'local inference': s => s.localBrowserAi || s.localPolicy || s.local,
  'vision input': s => s.modality === 'light_vision',
  'hosted routing, quotas and safety checks': s => s.neutralFallback || s.policyMode || s.trialCap,
};
const requiresWiring = Object.keys(wiringChecks);

function declaredWiring(...sources) {
  const flags = sources.flatMap(s => [s, s.features, s.requires, s.requiresWiring]).filter(Boolean)
    .map(s => Array.isArray(s) ? Object.fromEntries(s.map(name => [name, true])) : s);
  return requiresWiring.filter(name => flags.some(s => s[name] || wiringChecks[name](s)));
}

function inputLimits(spec, ext) {
  // Portable manifests budget the content. A hosted slot override budgets
  // the serialized message array, including roles and JSON escaping.
  const content = [spec.maxInputBytes, spec.max_input_bytes, spec.inputMaxBytes, spec.input_max_bytes]
    .filter(value => value !== undefined);
  const message = spec.maxMessageBytes ?? ext.max_input_bytes;
  const valid = n => Number.isSafeInteger(n) && n >= 0 && n <= 2_000_000;
  if (new Set(content).size > 1 || !content.every(valid) || (message !== undefined && !valid(message)) ||
      (ext.max_input_bytes !== undefined && message !== ext.max_input_bytes)) {
    throw problem('invalid_input_limit', 'Invalid or conflicting input limits in UTF-8 bytes.',
      'Use one integer maxInputBytes between 0 and 2000000. A hosted ext_json.max_input_bytes limits the entire messages array.');
  }
  return { ...(content.length && { maxInputBytes: content[0] }), ...(message !== undefined && { maxMessageBytes: message }) };
}

async function exportTasks() {
  const manifest = await readJson('4o2.json') ?? {};
  const portable = manifest.target === 'file';
  const ids = await readJson(portable ? '4o2.file.public.json' : '4o2.public.json') ?? {};
  const selected = values['task-id'];
  const candidates = new Map();
  const secrets = [];
  function remember(spec) {
    for (const secret of [spec.owner_token, spec.ownerToken, spec.runKey]) {
      if (typeof secret === 'string' && secret) secrets.push(secret);
    }
  }
  remember(manifest);
  remember(ids);

  // Only read quickstarts for this project. Older records may contain IDs alone.
  const paths = values.state ? [resolve(values.state)] : (await readdir(configDir, { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  })).filter(entry => entry.isFile() && /^quickstart-.*\.json$/.test(entry.name))
    .map(entry => join(configDir, entry.name)).sort();
  for (const path of paths) {
    const state = values.state ? await readState(path) : await readState(path).catch(() => undefined);
    if (!values.state && state?.project_dir !== process.cwd()) continue;
    if (!state?.slot_id) {
      if (values.state) throw new Error('Choose a private quickstart file with a task ID.');
      continue;
    }
    remember(state);
    candidates.set(state.slot_id, state);
  }
  if (!values.state && (manifest.tasks || hasPrompt(manifest) || manifest.slot_id || manifest.taskId || ids.slot_id)) {
    const entries = projectTasks(manifest, ids);
    const origin = manifest.origin ?? manifest.allowed_origin ?? ids.origin ?? (portable ? '*' :
      manifest.url && new URL(targetKey('web', manifest.url)).origin);
    for (const { alias, id, spec } of entries) {
      remember(spec);
      const key = id ?? (entries.length === 1 ? selected : undefined) ?? alias;
      candidates.set(key, { origin, accessMode: manifest.accessMode, allowPublicBrowser: manifest.allowPublicBrowser,
        ...candidates.get(key), ...spec });
    }
  }
  if (selected !== undefined) {
    const spec = candidates.get(selected);
    candidates.clear();
    candidates.set(selected, spec ?? {});
  }
  if (!candidates.size) candidates.set('default', {});
  if (candidates.size > 1 && (values.task !== undefined || values.labels !== undefined)) {
    throw new Error('Select one saved task with --task-id before overriding its prompt or labels.');
  }

  const tasks = Object.create(null);
  const origins = new Set();
  const { schemaIssue, jsonEqual } = portableOutput();
  for (const [id, spec] of candidates) {
    if (typeof id !== 'string' || !/^[\w-][\w.-]{0,127}$/.test(id) || id === '__proto__') {
      throw new Error('Use a task ID of 1–128 letters, digits, dots, dashes or underscores.');
    }
    const ext = typeof spec.ext_json === 'string' ? JSON.parse(spec.ext_json) : spec.ext_json ?? {};
    if (!record(ext)) throw new Error('Use an object for task ext_json.');
    const lists = values.labels !== undefined ? [parseLabels(values.labels)] :
      [spec.allowed_labels, spec.labels, ext.allowed_labels, spec.output?.labels].filter(v => v != null).map(parseLabels);
    const labels = lists[0];
    if (lists.some(list => !jsonEqual(list, labels)) || (spec.output?.kind === 'labels' && !labels)) {
      throw new Error('Missing or conflicting label lists for task ' + id + '.');
    }
    let prompt = values.task ?? taskPrompt(spec) ?? (values.labels !== undefined ? 'Classify the input.' : undefined);
    if (typeof prompt !== 'string' || !prompt.trim()) {
      throw problem('missing_prompt', 'No saved prompt for this task. An ID alone cannot restore its instructions.',
        'Run eject with --task "your original instructions" and --task-id ID or save the prompt in 4o2.json.');
    }
    const kind = spec.output?.kind;
    if (kind !== undefined && !['text', 'labels', 'json_object', 'json_schema'].includes(kind)) {
      throw new Error('Unsupported output kind for task ' + id + '.');
    }
    const schemas = [spec.schema, spec.outputSchema, spec.output_schema, spec.output_schema_json, spec.output?.schema]
      .filter(v => v != null).map(v => typeof v === 'string' ? JSON.parse(v) : v);
    const json = spec.modality === 'strict_json' || spec.outputMode === 'json' || spec.json || kind === 'json_object';
    const schema = schemas[0] ?? (json ? { type: 'object' } : null);
    const issue = schema && schemaIssue(schema);
    if (issue || schemas.some(s => !record(s) || !jsonEqual(s, schema)) || (kind === 'json_schema' && !schemas.length)) {
      const keyword = issue && /^[\w$-]{1,64}$/.test(issue) && !/token|4o2_run_|key/i.test(issue) ? ' (' + issue + ')' : '';
      throw problem('unsupported_output_schema', 'Invalid, conflicting or unsupported JSON schema for task ' + id + keyword + '.',
        'Use the portable schema subset or wire a separate validator before switching hosts.');
    }
    const maxTokens = spec.max_tokens_cap ?? spec.max_output_tokens ?? spec.maxTokens ?? 512;
    if ((schema !== null && (!record(schema) || labels)) || !Number.isSafeInteger(maxTokens) || maxTokens < 1) {
      throw new Error('Use a positive token cap and either a JSON object schema or labels.');
    }
    const origin = values.origin ?? spec.origin ?? spec.allowed_origin;
    const server = spec.quickstart === 'service' || spec.accessMode === 'service_only' || spec.allowPublicBrowser === false;
    const allowPublicBrowser = !server && (origin !== undefined || spec.allowPublicBrowser === true ||
      spec.quickstart === 'web' || spec.quickstart === 'public-keyless');
    if (allowPublicBrowser) {
      const allowed = origin ?? (spec.quickstart === 'public-keyless' ? '*' : defaultWebUrl);
      try { origins.add(allowed === '*' ? '*' : runtimeOrigin(allowed)); }
      catch {
        throw problem('invalid_origin', 'Invalid --origin for eject.',
          'Use --origin with an exact browser origin without paths or queries, for example --origin https://user.github.io.');
      }
    }
    if (values.labels !== undefined && values.task === undefined && spec.allowed_labels) {
      const previous = labelInstruction(spec.allowed_labels);
      if (prompt.endsWith(previous)) prompt = prompt.slice(0, -previous.length);
    }
    const wiring = declaredWiring(manifest, ext, spec);
    tasks[id] = { systemPrompt: prompt, labels: labels ?? null, schema, maxTokens, allowPublicBrowser,
      ...inputLimits(spec, ext), ...(wiring.length && { requiresWiring: wiring }) };
  }
  if (origins.size > 1) throw new Error('Choose one --origin or export separate tasks with --task-id.');
  const origin = [...origins][0] ?? '';
  // Whitelist task fields above, and refuse credentials pasted into a prompt or schema.
  const exported = JSON.stringify({ tasks, origin });
  if (/4o2_run_|owner_?token/i.test(exported) || secrets.some(secret => exported.includes(secret))) {
    throw new Error('Remove credentials from the task configuration before exporting.');
  }
  return { tasks, origin };
}

// This small client can be served by the new host even when the original SDK CDN is offline.
function browserClient() {
  const host = globalThis.document?.currentScript?.src;
  globalThis.O4O2 = { connect(options) {
    const { taskId, baseUrl, authOrigin } = typeof options === 'string' ? { taskId: options } : options;
    async function post(path, body, token) {
      const response = await fetch(new URL(path, baseUrl ?? authOrigin ?? host), {
        method: 'POST', redirect: 'error', credentials: 'omit', body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
      });
      const data = await response.json();
      if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status, code: data.error });
      return data;
    }
    return { async run(input, options = {}) {
      const grant = await post('/v1/oauth/device-grant', { task_id: taskId });
      return post('/v1/run', { ...(typeof input === 'string' ? { input } : input), ...options, taskId }, grant.access_token);
    } };
  } };
}

function workerSource(vars) {
  return String.raw`// SPDX-License-Identifier: MIT
const { default: tasks } = await import('./tasks.json', { with: { type: 'json' } }).catch(error => {
  // Node 20.0-20.9 requires the older JSON import syntax.
  if (error.code !== 'ERR_IMPORT_ASSERTION_TYPE_MISSING') throw error;
  return import('./tasks.json', { assert: { type: 'json' } });
});

const ids = Object.keys(tasks);
const encoder = new TextEncoder();
const client = ${JSON.stringify('(' + browserClient.toString() + ')();')};
const { schemaIssue, localModelSchema, validateOutput } = (${portableOutput.toString()})();
const contracts = new Map();
let requestLimit = 524288;
for (const id of ids) {
  const { labels, schema, maxInputBytes, maxMessageBytes } = tasks[id];
  if (schema != null && schemaIssue(schema)) throw new Error('Invalid or unsupported output schema for ' + id);
  const kind = labels ? 'labels' : schema ? 'json_schema' : 'text';
  contracts.set(id, { kind, labels, schema });
  // A single input byte can occupy six bytes when JSON escaped.
  requestLimit = Math.max(requestLimit, 6 * (maxInputBytes ?? maxMessageBytes ?? 65536) + 16384);
}

// Compare fixed-length hashes in both the Workers and Node runtimes.
async function authenticated(header, key) {
  if (!key || !header) return false;
  const hash = text => crypto.subtle.digest('SHA-256', encoder.encode(text));
  const [a, b] = await Promise.all([hash(header), hash('Bearer ' + key)]);
  const expected = new Uint8Array(b);
  return new Uint8Array(a).reduce((diff, byte, i) => diff | (byte ^ expected[i]), 0) === 0;
}

async function readJson(message, limit = 524288) {
  const decoder = new TextDecoder();
  let text = '', size = 0;
  for await (const chunk of message.body) {
    size += chunk.byteLength;
    if (size > limit) throw new RangeError();
    text += decoder.decode(chunk, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

export default {
  async fetch(request, env) {
    const start = Date.now(), path = new URL(request.url).pathname, method = request.method;
    const chat = path === '/v1/chat/completions', grant = path === '/v1/oauth/device-grant';
    const origin = request.headers.get('Origin'), allowed = env.ALLOWED_ORIGIN ?? ${JSON.stringify(vars.ALLOWED_ORIGIN)};
    const browser = origin && (allowed === '*' || origin === allowed) && ids.some(id => tasks[id].allowPublicBrowser);
    const headers = new Headers({ Vary: 'Origin', 'Cache-Control': 'no-store' });
    const reply = (data, status = 200) => {
      headers.set('X-4O2-Timing-Ms', 'total=' + (Date.now() - start));
      return Response.json(data, { status, headers });
    };
    const fail = (status, code) => reply({ error: chat
      ? { code, message: code, type: status >= 500 ? 'server_error' : 'invalid_request_error' } : code }, status);
    if (browser) {
      headers.set('Access-Control-Allow-Origin', allowed);
      headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, DPoP, X-4O2-Timing');
      headers.set('Access-Control-Expose-Headers', 'X-4O2-Timing-Ms, X-Receipt-Id');
    }
    if (method === 'OPTIONS') return browser ? new Response(null, { status: 204, headers }) : fail(403, 'origin_denied');
    if (method === 'GET' && path === '/health') return reply({ ok: true, mode: 'self-hosted-escape-hatch', tasks: ids });
    if (method === 'GET' && (path === '/v1/4o2.js' || path === '/4o2.js')) {
      headers.set('Content-Type', 'application/javascript;charset=utf-8');
      return new Response(client, { headers });
    }
    if (origin && !browser) return fail(403, 'origin_denied');
    const authorized = await authenticated(request.headers.get('Authorization'), env.SELF_HOST_RUN_KEY);
    if (method === 'GET' && path === '/v1/models') {
      const visible = ids.filter(id => authorized || (browser && tasks[id].allowPublicBrowser));
      if (!visible.length) return fail(401, 'unauthorized');
      return reply({ object: 'list', data: visible.map(id => ({ id, object: 'model', created: 0, owned_by: 'self' })) });
    }
    if (method !== 'POST' || !(chat || grant || path === '/v1/run')) return fail(404, 'not_found');
    let body;
    try { body = await readJson(request, requestLimit); }
    catch (error) { return error instanceof RangeError ? fail(413, 'input_too_large') : fail(400, 'invalid_json'); }
    const id = chat ? body?.model : body?.taskId ?? body?.slotId ?? body?.task_id ?? body?.slot_id;
    if (typeof id !== 'string' || !Object.hasOwn(tasks, id)) return fail(404, 'unknown_task');
    const task = tasks[id];
    if (grant || task.allowPublicBrowser) {
      if (!browser || !task.allowPublicBrowser) return fail(403, 'origin_denied');
      // Public tasks trust only the configured origin. This SDK nonce grants no server access.
      if (grant) return reply({ access_token: crypto.randomUUID(), token_type: body.dpop_jkt ? 'DPoP' : 'Bearer',
        expires_in: 300, memory_only: true, scope: 'invoke' });
    } else if (!authorized) return fail(401, 'unauthorized');

    if (body.stream !== undefined && typeof body.stream !== 'boolean') return fail(400, 'invalid_stream');
    if (body.stream) return fail(400, 'streaming_not_supported');
    if (body.json !== undefined && typeof body.json !== 'boolean') return fail(400, 'invalid_json_mode');
    if (body.json && task.labels) return fail(400, 'invalid_json_mode');
    if (body.input !== undefined && (chat || body.messages !== undefined)) return fail(400, 'invalid_input');
    const messages = body.messages ?? (!chat && [{ role: 'user', content: body.input }]);
    if (!Array.isArray(messages) || !messages.length ||
        messages.some(m => !['user', 'assistant'].includes(m?.role) || typeof m.content !== 'string')) {
      return fail(400, 'invalid_input');
    }
    if (task.maxMessageBytes !== undefined && encoder.encode(JSON.stringify(messages)).length > task.maxMessageBytes) {
      return fail(400, 'input_budget');
    }
    const contentLimit = task.maxInputBytes ?? task.maxMessageBytes ?? 65536;
    if (messages.reduce((n, m) => n + encoder.encode(m.content).length, 0) > contentLimit) return fail(413, 'input_too_large');
    const limits = [body.maxTokens, body.max_tokens, body.max_completion_tokens].filter(n => n !== undefined);
    const limit = limits.length ? limits[0] : task.maxTokens;
    if (new Set(limits).size > 1 || !Number.isSafeInteger(limit) || limit < 1) return fail(400, 'invalid_max_tokens');
    const base = env.UPSTREAM_BASE_URL ?? ${JSON.stringify(vars.UPSTREAM_BASE_URL)};
    const model = env.UPSTREAM_MODEL ?? ${JSON.stringify(vars.UPSTREAM_MODEL)};
    if (!base || !model || !env.UPSTREAM_API_KEY) return fail(503, 'upstream_not_configured');
    let choice;
    try {
      const url = new URL(base.replace(/\/+$/, '') + '/chat/completions');
      if (/(^|\.)4o2\.org\.*$/i.test(url.hostname) || url.username || url.password) return fail(503, 'invalid_upstream');
      let content = task.systemPrompt;
      if (task.schema) content += '\nReturn JSON matching ' + JSON.stringify(localModelSchema(task.schema));
      else if (body.json) content += '\nReturn only valid JSON.';
      if (task.labels && !task.labels.every(label => content.includes(label))) {
        content += '\nReturn exactly one label from ' + JSON.stringify(task.labels) + ' and nothing else.';
      }
      const response = await fetch(url.href, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(25000),
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.UPSTREAM_API_KEY },
        body: JSON.stringify({ model, max_tokens: Math.min(limit, task.maxTokens),
          messages: [{ role: 'system', content }, ...messages.map(({ role, content }) => ({ role, content }))] }),
      });
      if (!response.ok) return fail(502, 'upstream_error');
      choice = (await readJson(response)).choices?.[0];
    } catch { return fail(502, 'upstream_error'); }
    if (['length', 'max_tokens', 'max_output_tokens', 'model_context_window_exceeded', 'content_filter', 'safety',
      'refusal', 'blocklist', 'prohibited_content', 'recitation', 'spii'].includes(String(choice?.finish_reason).toLowerCase())) {
      return fail(502, 'invalid_output');
    }
    const output = body.json && !task.schema ? { kind: 'json_object' } : contracts.get(id);
    const answer = validateOutput(output, choice?.message?.content,
      messages.filter(m => m.role === 'user').map(m => m.content));
    if (!answer) return fail(502, 'invalid_output');
    const receiptId = crypto.randomUUID();
    headers.set('X-Receipt-Id', receiptId);
    const result = { ...answer, receiptId };
    return chat ? reply({ ...result, id: 'chatcmpl-' + receiptId, object: 'chat.completion', model: id,
      created: Math.floor(start / 1000), choices: [{ index: 0, message: { role: 'assistant', content: answer.outputText }, finish_reason: 'stop' }] })
      : reply(result);
  },
};
`;
}

const nodeSource = `// SPDX-License-Identifier: MIT
import { createServer } from 'node:http';
import worker from './worker.mjs';

const server = createServer(async (req, res) => {
  try {
    const request = new Request(new URL(req.url, 'http://localhost'), {
      method: req.method, headers: req.headers, duplex: 'half',
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : req,
    });
    const response = await worker.fetch(request, process.env);
    // Never reuse a socket after rejecting a partially read request.
    if (request.body && !req.readableEnded) res.setHeader('Connection', 'close');
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(new Uint8Array(await response.arrayBuffer()));
  } catch {
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end('{"error":"internal_error"}');
  }
});

server.listen(Number(process.env.PORT ?? 8787), () => {
  console.log('Listening on port ' + server.address().port);
});
`;

const deploymentGuide = `# Self-hosted escape hatch

Review \`tasks.json\` and keep its prompts private. All requests use your provider account.
The browser client exposes only \`connect\` and buffered \`run\`. Both server routes validate whole answers,
including fenced JSON, against the exported labels or schema. Per-task \`maxInputBytes\` limits the sum of
UTF-8 message contents (default 65,536 bytes). A hosted \`maxMessageBytes\` limit counts the serialized
message array instead. If both limits are present, both apply.

## Before switching hosts

You must wire these features separately if your app uses them: ${requiresWiring.join(', ')}.
Check each task's \`requiresWiring\` list and review your app code as well. Older task records can omit features.
The public device-grant endpoint only issues a browser nonce. It supplies no account identity or save access.

## Deploy

Set \`UPSTREAM_BASE_URL\` (including the API version) and \`UPSTREAM_MODEL\` for a custom provider.
Choose a fresh random \`SELF_HOST_RUN_KEY\` for server tasks. Keep both keys on the server.
For public tasks set \`ALLOWED_ORIGIN\` to your exact website origin. \`*\` allows any site.
Anyone can forge an Origin outside a browser. Rate-limit public tasks and set a provider spending cap.

**Cloudflare** — Check \`vars\` in \`wrangler.jsonc\`. For server tasks run \`npx wrangler secret put SELF_HOST_RUN_KEY\`.
Then run \`npx wrangler secret put UPSTREAM_API_KEY && npx wrangler deploy\`.
**Node 20+** — Export \`UPSTREAM_API_KEY\` and the settings above, then run \`node server.mjs\` (default \`PORT=8787\`).
Check \`GET /health\` for your task IDs and try a buffered text call before switching traffic.

- Server — \`client = OpenAI(base_url="https://your-worker.example/v1", api_key=os.environ["SELF_HOST_RUN_KEY"])\` (keep \`model=taskId\`).
- Browser — Load \`https://your-worker.example/v1/4o2.js\` and use \`O4O2.connect({ taskId, baseUrl: "https://your-worker.example" })\`. A local copy of the full SDK uses \`authOrigin\` instead.
- HTTP — POST \`{"taskId":"...","input":"hello"}\` to \`/v1/run\` with \`Authorization: Bearer <SELF_HOST_RUN_KEY>\`.

## MIT License
Copyright (c) 2026 create-4o2 contributors

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
`;

async function eject() {
  const provider = values.provider ?? 'groq';
  if (!Object.hasOwn(providers, provider)) throw new Error('Use --provider groq, openai, openrouter or custom.');
  const { tasks, origin } = await exportTasks();
  const [UPSTREAM_BASE_URL, UPSTREAM_MODEL] = providers[provider];
  const vars = { UPSTREAM_BASE_URL, UPSTREAM_MODEL, ALLOWED_ORIGIN: origin };
  const config = { name: '4o2-escape-hatch', main: 'worker.mjs', compatibility_date: '2026-12-13',
    compatibility_flags: ['fetch_redirect_error'],
    observability: { enabled: true, traces: { enabled: true, head_sampling_rate: 0.01 } }, vars };
  const out = resolve(values.out ?? '4o2-escape-hatch');
  const files = {
    'tasks.json': JSON.stringify(tasks, null, 2) + '\n',
    'worker.mjs': workerSource(vars),
    'server.mjs': nodeSource,
    'wrangler.jsonc': JSON.stringify(config, null, 2) + '\n',
    'README.md': deploymentGuide,
  };
  await mkdir(out, { recursive: true });
  if (!(await lstat(out)).isDirectory()) throw new Error('Choose a directory without a symlink for --out.');
  // Check every destination before writing any file, including dangling symlinks.
  for (const name of Object.keys(files)) {
    const info = await lstat(join(out, name)).catch(error => { if (error.code !== 'ENOENT') throw error; });
    if (info && !info.isFile()) throw new Error('Refusing to replace a symlink or directory at ' + name + '.');
    if (info && !values.force) throw new Error(name + ' already exists. Choose another --out or pass --force.');
  }
  for (const [name, content] of Object.entries(files)) {
    const path = join(out, name);
    const mode = name === 'tasks.json' ? 0o600 : 0o644;
    if (values.force) await replaceFile(path, content, mode);
    else await writeFile(path, content, { flag: 'wx', mode });
  }
  const taskIds = Object.keys(tasks);
  const taskWiring = Object.fromEntries(taskIds.filter(id => tasks[id].requiresWiring).map(id => [id, tasks[id].requiresWiring]));
  if (values.json) return printJson({ ok: true, out, provider, taskIds, origin, files: Object.keys(files),
    delivery: 'buffered', requiresWiring, taskWiring });
  console.log('Exported ' + taskIds.length + ' task(s) for ' + provider + ' to ' + out +
    (origin ? '\nPublic browser origin: ' + origin : '') +
    '\nBuffered calls only. Wire these features separately if used: ' + requiresWiring.join(', ') + '.' +
    Object.entries(taskWiring).map(([id, features]) => '\n  ' + id + ' requires ' + features.join(', ')).join('') +
    '\nFollow README.md to set fresh keys and deploy.');
}

// A static hint, never a claim that an arbitrary application's fallback runs.
function fallbackNear(source, index, python) {
  const before = source.slice(Math.max(0, index - 2048), index);
  const after = source.slice(index, index + 2048);
  if (python) {
    // Match a surrounding try/except, not an earlier, finished statement.
    const lines = before.split('\n');
    const indent = lines.pop().match(/^\s*/)[0].length;
    const start = lines.reverse().find(line => line.trim() && line.search(/\S/) < indent);
    const end = after.split('\n').slice(1).find(line => line.trim() && line.search(/\S/) < indent);
    return /^\s*try\s*:/.test(start ?? '') && /^\s*except\b/.test(end ?? '');
  }
  const block = before.split(/\bcatch\b/).at(-1);
  if (/\btry\s*\{/.test(block) && /\}\s*catch\b/.test(after)) return true;
  return /\.catch\s*\(|\b(?:fallback|onerror)\b/i.test(after.split(';', 1)[0]);
}

async function blackoutCheck() {
  const root = resolve(values.dir ?? '.');
  const warnings = [], unprotected = [], manifests = [], escapeHatches = [];
  const referenced = new Set(), saved = new Set();
  let filesScanned = 0, calls = 0, bytes = 0, skipped = false;
  async function scan(folder) {
    const entries = await readdir(join(root, folder), { withFileTypes: true });
    const config = {};
    for (const entry of entries) {
      const name = entry.name, file = join(folder, name), path = join(root, file);
      if (name.startsWith('.') || path === configDir || entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        if (!['node_modules', 'vendor', 'coverage'].includes(name)) await scan(file);
        continue;
      }
      if (!entry.isFile() || !/\.(?:html?|[cm]?[jt]sx?|py|vue|svelte|jsonc?)$/i.test(name) ||
          /^(?:quickstart-.*|package-lock)\.json$/.test(name)) continue;
      const { size } = await lstat(path);
      if (size > 1024 * 1024 || bytes + size > 16 * 1024 * 1024) { skipped = true; continue; }
      bytes += size;
      const source = await readFile(path, 'utf8');
      filesScanned++;
      if (['4o2.json', '4o2.public.json', '4o2.file.public.json', 'tasks.json'].includes(name)) {
        try { config[name] = JSON.parse(source); } catch { warnings.push('Invalid JSON in ' + file); continue; }
        const specs = config[name];
        if (name === 'tasks.json' && record(specs) && Object.keys(specs).length && Object.values(specs).every(hasPrompt)) {
          manifests.push(file);
          for (const id of Object.keys(specs)) saved.add(id);
          if (entries.some(item => item.isFile() && item.name === 'worker.mjs')) escapeHatches.push(folder || '.');
        }
      }
      const ids = /(?:\b(?:taskId|slotId|slot_id|task_id)["']?\s*[:=]|O4O2\.connect\s*\()\s*["'`]([\w.-]{1,128})["'`]/g;
      for (const match of source.matchAll(ids)) referenced.add(match[1]);
      const hosted = /\b4o2\.org\b/i.test(source);
      if (!hosted && !/\bO4O2\s*\./.test(source)) continue;
      if (/<script\b[^>]*\bsrc\s*=\s*["'][^"']*4o2\.org\//i.test(source)) {
        warnings.push(file + ' loads a script from 4o2.org. Serve a local copy for a blackout.');
      }
      if (/\.jsonc?$/.test(name)) continue;
      const python = /\.py$/i.test(name);
      const sites = source.matchAll(python
        ? /\burlopen\s*\(|\brequests\.(?:get|post)\s*\(|\.chat\.completions\.create\s*\(/g
        : /\bO4O2\s*\.\s*ask\s*\(|\bfetch\s*\(|\baxios\.(?:get|post)\s*\(|\.(?:run|stream|chat\.completions\.create)\s*\(/g);
      for (const site of sites) {
        const start = site.index + site[0].length;
        const host = /^\s*["'`]https?:\/\/([\w.-]+)/i.exec(source.slice(start, start + 256))?.[1];
        if (host && !/(^|\.)4o2\.org$/i.test(host)) continue;
        // OpenAI clients put the public task ID in model, not taskId. Limit
        // the search to this call so a second client cannot supply the ID.
        if (hosted && site[0].startsWith('.chat.completions.create')) {
          const args = source.slice(start, start + 2048).split(')', 1)[0];
          const model = /\bmodel["']?\s*[:=]\s*["'`]([\w.-]{1,128})["'`]/.exec(args)?.[1];
          if (validId(model)) referenced.add(model);
        }
        calls++;
        if (!fallbackNear(source, site.index, python) && unprotected.at(-1) !== file) unprotected.push(file);
      }
    }
    const manifest = config['4o2.json'];
    if (record(manifest)) {
      const file = join(folder, '4o2.json');
      const ids = config[manifest.target === 'file' ? '4o2.file.public.json' : '4o2.public.json'];
      try {
        const entries = projectTasks(manifest, ids ?? {});
        if (entries.every(({ spec }) => hasPrompt(spec))) manifests.push(file);
        for (const { alias, id, spec } of entries) {
          if (id) referenced.add(id);
          if (hasPrompt(spec)) saved.add(id ?? alias);
        }
      } catch { warnings.push('Check the tasks in ' + file); }
    }
  }
  await scan('');
  if (skipped) warnings.push('Scan incomplete. Some files exceeded the 1 MiB file or 16 MiB project limit.');
  if (unprotected.length) warnings.push('No nearby try/catch or fallback for possible 4o2.org calls in ' + unprotected.join(', '));
  const missing = [...referenced].some(id => !saved.has(id));
  if (!manifests.length || missing) warnings.push((missing ? 'A taskId alone cannot restore the prompt. ' : '') +
    'Save each taskId with its prompt in 4o2.json or export matching tasks.json.');
  const ejectCommand = escapeHatches.length ? undefined : 'npx --yes create-4o2@latest eject';
  const hasFallback = calls ? !unprotected.length : null;
  const result = { ok: true, ready: !warnings.length && !ejectCommand, filesScanned, calls, hasFallback,
    hasPortableTasks: !!manifests.length && !missing, manifests, escapeHatches, unprotected, warnings, ejectCommand };
  if (values.json) return printJson(result);
  console.log(['Offline blackout check (static) — ' + filesScanned + ' files',
    hasFallback === null ? 'No recognizable calls found.' : hasFallback ? 'Found fallback handling near all detected calls.' :
      'Review fallback handling before a blackout.',
    'Saved task prompts: ' + (manifests.join(', ') || 'none'),
    'Self-hosted package: ' + (escapeHatches.join(', ') || 'none'),
    ...warnings.map(message => 'Warning: ' + message), ejectCommand].filter(Boolean).join('\n'));
}

async function main() {
  const parsed = parseArgs({ args, options, allowPositionals: true });
  values = parsed.values;
  if (values.version) {
    const cliVersion = '0.2.9'; // synced by sync-use-plan.mjs
    const pkg = await readJson(new URL('../package.json', import.meta.url));
    return console.log(pkg?.name === 'create-4o2' ? pkg.version : cliVersion);
  }
  if (values['trust-mode'] !== undefined && !['open-horizon', 'classic'].includes(values['trust-mode'])) {
    throw new Error('Use --trust-mode open-horizon or --trust-mode classic.');
  }
  if (command === 'eject' || command === 'blackout-check') {
    if (values.help) return console.log(usage);
    const allowed = command === 'eject'
      ? ['out', 'task', 'task-id', 'labels', 'origin', 'provider', 'state', 'force', 'json'] : ['dir', 'json'];
    if (parsed.positionals.length || Object.keys(values).some(key => !allowed.includes(key))) {
      throw new Error('Check the command options with 4o2 --help.');
    }
    return command === 'eject' ? eject() : blackoutCheck();
  }
  const windows = process.platform === 'win32' || (process.env.PSModulePath && !process.env.SHELL);
  shell = values.shell ?? (windows ? 'powershell' : 'posix');
  if (shell === 'sh') shell = 'posix';
  if (!['posix', 'powershell', 'cmd'].includes(shell)) throw new Error('Use --shell powershell, cmd or posix (sh).');
  // Keep explicit setup/manifest commands and the standalone script's legacy
  // defaults. The package launcher opens the short wizard on a terminal.
  const launcher = ['create-4o2', '4o2'].includes(basename(process.argv[1])) || process.env.npm_command === 'exec';
  const projectSetup = ['url', 'callback', 'target', 'config', 'out', 'no-out', 'fork', 'no-localhost', 'disallow-localhost']
    .some(k => values[k] !== undefined);
  if (!subcommand && !projectSetup && (quickOptions.some(k => k !== 'name' && values[k] !== undefined) ||
      (launcher && tty && !values.json && !values.help))) command = 'quickstart';
  if (command === 'init' && values.service) command = 'quickstart';
  if (command !== 'quickstart' && command !== 'doctor' &&
      [...modes, 'app-id', 'task-id', 'where', 'call', 'target-runtime', 'stream-profile', 'base-url', 'no-smoke', 'labels', 'shell'].some(k => values[k] !== undefined)) {
    throw new Error('Use these options with 4o2 quickstart or 4o2 doctor.');
  }
  if (values['save-only'] && (command !== 'init' || values.fork || values.target || values.task !== undefined)) {
    throw new Error('Use init --save-only on a website or native callback without a task.');
  }
  if (command !== 'preview' && (values.minutes !== undefined || values.calls !== undefined)) throw new Error('Use these limits with preview.');
  if (command !== 'plan' && ['need','provides','has-local','local-only','allow-online','outbound'].some(k => values[k] !== undefined)) {
    throw new Error('Use these constraints with 4o2 plan only.');
  }
  if (values.fork) {
    if (!['setup', 'init', 'sync', 'fork'].includes(command)) throw new Error('--fork is a project setup option.');
    command = 'fork';
  }
  const [operand] = parsed.positionals;
  if (values.help) {
    console.log(usage + (basename(process.argv[1]) === 'setup.mjs' && command === 'setup' ? '' :
      '\n4o2 plan [--need execute,draft,portable-save,sync,preview] [--has-local] [--provides NAME] [--local-only | --allow-online] [--outbound none|selected|allow] [--json]' +
      '\n4o2 preview --task TEXT --calls N --minutes N | preview-status ID | preview-stop ID' +
      '\n4o2 init [-y] [--save-only] | sync [--config FILE] [--no-out] | fork [--url URL] | test [slot] [--input TEXT] [--save --expected TEXT] | ship <https-url> | status | retire <old-slot-uuid> | restore <slot-uuid>' +
      '\nCheck each task with sync or status [--runtime-origin ORIGIN|null] [--assurance device|passkey]. Use --json for machine output.'));
    return;
  }
  if (command === 'quickstart' || command === 'doctor') {
    const allowed = ['base-url', 'server', 'state', 'json', 'shell', ...(command === 'doctor' ? doctorOptions : quickOptions)];
    if (parsed.positionals.length || Object.keys(values).some(k => !allowed.includes(k)) || (values.server && values['base-url'])) {
      throw new Error('Check the command options with 4o2 --help.');
    }
    if (command === 'doctor') return doctor();
    if ((await readJson('4o2.json'))?.localOnly) throw new Error('This project limits work to the local device.');
    return quickstart();
  }
  if (command === 'plan') {
    if (parsed.positionals.length) throw new Error('Use 4o2 plan --help for supported flags.');
    return plan();
  }
  if (command.startsWith('preview')) return preview(parsed.positionals);
  checkOptions();
  if (parsed.positionals.length > (['ship', 'test', 'retire', 'restore'].includes(command) ? 1 : 0)) throw new Error('Unexpected command or argument. Use --help.');
  const configPath = resolve(values.config || '4o2.json');
  if (process.argv.length === 2 && basename(process.argv[1]) !== 'setup.mjs' && tty &&
      await readJson(configPath) === undefined && await readJson('4o2.public.json') === undefined) command = 'init';
  const legacy = command === 'setup';
  let manifest = await readJson(configPath);
  if (manifest?.localOnly !== undefined && manifest.localOnly !== false) {
    throw new Error('This manifest limits work to the local device. Use 4o2 plan or an offline handler.');
  }
  if (legacy && (manifest?.requires !== undefined || manifest?.mode === 'save-only' || (manifest?.version ?? 1) !== 1)) {
    throw new Error('Use 4o2 plan and 4o2 sync for a capability manifest.');
  }
  if (['sync', 'fork'].includes(command) && !record(manifest)) throw new Error('Create a configuration with 4o2 init or pass --config.');
  let input = await projectInputs(manifest);
  const portable = input.target === 'file';
  const defaultOutput = resolve(portable ? '4o2.file.public.json' : '4o2.public.json');
  const output = values.out ? resolve(values.out) : legacy ? undefined : defaultOutput;
  if (!legacy && (output === configPath || values.state && resolve(values.state) === configPath)) throw new Error('Choose separate config, private state and public output files.');
  if (command === 'ship' && (portable || manifest?.target === 'file')) throw portableShipError();
  if (portable && (values['no-localhost'] || values['disallow-localhost'])) {
    throw new Error('File delivery accepts any origin. Choose --url for a restricted website.');
  }
  const separateSite = values.url !== undefined && (!manifest?.url ||
    targetKey('web', values.url) !== targetKey('web', manifest.url));
  if (command === 'init') {
    if (manifest && separateSite) {
      throw problem('target_mismatch', 'The requested website differs from the existing manifest.',
        'Use 4o2 sync --url <project-url> --out <separate-public-file> or create a separate manifest with --config.');
    }
    manifest = await initManifest(configPath, manifest, input);
    input = await projectInputs(manifest, {});
    if (portable !== (input.target === 'file')) throw new Error('The delivery target changed during init. Check the configuration.');
  }
  const provisioning = ['init', 'sync', 'fork'].includes(command);
  const needs = provisioning ? manifestNeeds(manifest) : [];
  const saveOnly = needs.includes('sync') && !needs.includes('execute');
  if (values['save-only'] && !saveOnly) throw new Error('Existing configuration preserved. Use a fresh save-only manifest.');
  if (provisioning) {
    const route = planUse({ target: portable ? 'file' : input.callback ? 'native' : 'web', version: manifest.version,
      localOnly: manifest.localOnly, requires: needs, allowOnline: true });
    if (route.decision !== 'hosted' || needs.some(k => !['sync', 'execute'].includes(k))) {
      throw new Error('Use 4o2 plan to review these needs before setup. Only request the online capabilities you want to provision.');
    }
  }
  const entries = provisioning && !saveOnly ? taskEntries(manifest) : undefined;
  if (portable && entries?.some(([, fields]) => fields.capability_tier === 't3-deep')) {
    throw new Error('File delivery supports t1-lite and t2-core. Use a separate website for tasks that require sign-in.');
  }
  const existingOutput = output ? await readJson(output) : undefined;
  // A second build may share a task spec but must never inherit the first target's public IDs.
  const prior = existingOutput === undefined && !legacy && output !== defaultOutput && !separateSite
    ? await readJson(defaultOutput) : existingOutput;
  const explicitState = values.state ? await readState(resolve(values.state)) : undefined;
  const ctx = await discover(input, prior, output, explicitState);
  if (!legacy && ctx.existingState && !ctx.appId) await recoverV1(ctx);
  let result;
  if (legacy) result = await legacySetup(ctx, input);
  else if (saveOnly) result = await syncSaves(ctx, input);
  else if (entries) result = await sync(ctx, input, manifest, entries);
  else if (!validId(ctx.appId)) throw new Error('Run 4o2 sync to record this app ID.');
  else if (command === 'test') result = await calibration(ctx, operand);
  else if (command === 'ship') result = await ship(ctx, operand, manifest, configPath);
  else if (command === 'retire' || command === 'restore') result = await setRetired(ctx, operand, command === 'retire');
  else result = await status(ctx);
  if (!legacy && tty && !values.json) {
    if (saveOnly) console.error('Save binding ready for ' + input.name + '.');
    else if (entries) console.error('Synced ' + entries.length + ' task(s) for ' + input.name + '. ' + result.unchanged.length + ' unchanged.');
    else if (command === 'ship') console.error('Promoted ' + input.name + ' to ' + result.origin + '.');
    else if (command === 'status') for (const [alias, check] of Object.entries(result.checks)) {
      console.error(result.app.name + ' / ' + alias + ' — ' + (check.ready ? 'ready' : check.blockers.join(', ')));
    }
    else if (command === 'retire' || command === 'restore') console.error((result.retired ? 'Retired ' : 'Restored ') + result.slot_id + '.');
    else console.error(result.mode === 'preview' ? 'Preview complete.' : 'Calibration ' + result.status + '.');
  }
  printJson(result);
}

function redact(message) {
  const text = message.replace(/4o2_run_[\w-]+\.[\w-]+/gi, '[redacted]');
  return credential ? text.replaceAll(credential, '[redacted]') : text;
}

function printJson(value) {
  console.log(redact(JSON.stringify(value, (key, item) => ['owner_token', 'ownerToken', 'runKey'].includes(key) ? undefined : item, 2)));
}

await main().catch(error => {
  if (error instanceof SyntaxError) error = problem('invalid_json', 'A project file contains invalid JSON.',
    'Restore a valid JSON copy of the project configuration before retrying.');
  const message = redact(error.message);
  if (command === 'setup' && !values?.json) console.error(message + (error.hint ? '\n' + error.hint : ''));
  if (command !== 'setup' || values?.json || args.includes('--json') || !tty) {
    printJson({ ok: false, error: error.code || 'invalid_request', message,
      hint: error.hint || 'Check the arguments and configuration with 4o2 --help.', ...error.details });
  }
  process.exitCode = 1;
});
