import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { mirrorDifferences } from "../scripts/check-mirrors.mjs";
import { mount } from "./helpers/starter.mjs";

const root = new URL("../", import.meta.url);
const companion = new URL("../4o2/", root);
const folder = "examples/local-first-delegation";
const read = file => readFileSync(new URL(file, root), "utf8");
const pages = "https://another-creator.github.io/takes/";
const good = { outputJson: { picture: 2, audio: 1 } };

// Standalone clones need no SDK download. Exercise the page's actual callbacks
// with a fake transport, and also run against the real SDK in paired checkouts.
function mockDelegate({ client, evaluate, outbound, verify, runOptions }) {
  let cloudCalls = 0, pending;
  return {
    cancel() { pending?.abort(); },
    stats() { return { cloudCalls }; },
    async step(observation) {
      pending = new AbortController();
      const result = evaluate(observation);
      assert.equal(result.status, "delegate");
      const input = outbound(result.evidence, observation);
      assert.ok(input);
      const signal = AbortSignal.any([pending.signal, result.runOptions.signal]);
      cloudCalls++;
      const response = await client.run(input, { ...runOptions, signal });
      if (response.neutralFallback) return { status: "fallback" };
      const check = verify(response, observation);
      return check.ok ? { status: "delegated", value: check.value } : { status: "fallback" };
    },
  };
}
const open = (t, options = {}) => mount(t, folder, { delegate: mockDelegate, run: () => good, ...options });
function policy(nodes, value) {
  nodes.policy.value = value;
  nodes.policy.onchange();
}
function input(node, value) {
  node.value = value;
  node.oninput();
}
const data = nodes => JSON.parse(decodeURIComponent(nodes.download.href.split(",")[1]));

test("the fork setup command matches the task and a blank foreign copy never loads the SDK", async t => {
  const html = read(folder + "/index.html");
  const intro = html.match(/^<!doctype html>\s*<!--([\s\S]*?)-->/i)[1];
  assert.match(intro, /AI coding agents/);
  assert.match(intro, /taskId/);
  assert.match(html, /O4O2\.delegate\(/);
  for (const file of ["README.md", "skills/4o2-connect/SKILL.md"]) assert.ok(read(file).includes(folder));
  for (const url of [pages, "https://html-classic.itch.zone/game/", "https://localhost.example/",
    "file:///tmp/index.html", "http://127.0.0.1.example/", "file://localhost/tmp/index.html"]) {
    const { nodes, scripts, calls, connections } = open(t, { url });
    assert.equal(nodes.setup.hidden, false);
    const command = nodes.command.textContent;
    assert.ok(command.startsWith("npx --yes create-4o2@latest --where browser --name field-take-reconciler --task"));
    assert.ok(intro.includes(command) && read(folder + "/README.md").includes(command));
    for (const mode of ["none", "selected", "allow"]) {
      policy(nodes, mode);
      assert.equal(nodes.suggest.disabled, true);
      await nodes.suggest.onclick();
    }
    nodes.keep.onclick();
    assert.match(nodes.status.textContent, /keep locally/);
    assert.deepEqual([scripts, connections, calls], [[], [], []]);
  }
});

test("5× gain, a changed event, clipping and sequential telemetry resolve with zero calls", async t => {
  const { nodes: n, scripts, calls, connections } = open(t);
  assert.equal(n.policy.value, "none");
  assert.equal(n.payload.textContent, "Nothing");
  await n.suggest.onclick();
  assert.deepEqual(data(n).map(x => x.snrRatio), [4, 4, null]);
  assert.equal(n.ratio.textContent, "4.0× noise floor");
  input(n.peak, "0.40");
  assert.equal(n.ratio.textContent, "2.0× noise floor");
  n.log.children[0].onclick();
  assert.equal(n.ratio.textContent, "4.0× noise floor");
  policy(n, "allow");
  n.log.children[2].onclick();
  for (const value of [true, false]) {
    n.clipped.checked = value;
    if (!value) input(n.floor, "");
    n.clipped.oninput();
    assert.equal(n.ratio.textContent, "Unverified — re-record or check mic");
    assert.ok(n.keep.disabled && n.suggest.disabled);
    assert.equal(data(n)[2].tag, "unverified");
  }
  n.add.onclick();
  assert.equal(n.title.textContent, "Take 04");
  input(n.note, "use take 2");
  input(n.floor, "0.04");
  for (const peak of ["", "0", "-1", "0.02", "0.04", "1.01", "NaN"]) {
    input(n.peak, peak);
    assert.ok(n.suggest.disabled);
    assert.equal(data(n)[3].snrRatio, null);
  }
  input(n.peak, "0.24");
  assert.equal(data(n)[3].snrRatio, 6);
  for (const tag of ["keep", "scrap", "hold"]) {
    input(n.note, "  " + tag.toUpperCase() + "  ");
    assert.equal(data(n)[3].tag, tag);
    assert.equal(n[tag]["aria-pressed"], "true");
    await n.suggest.onclick();
    assert.ok(n.suggest.disabled);
  }
  input(n.note, "Unnumbered aside");
  assert.ok(n.suggest.disabled);
  assert.equal(n.count.textContent, "0 model calls");
  assert.deepEqual([scripts, connections, calls], [[], [], []]);
});

test("redacted and full note previews match the bounded JSON request on loopback and in a fork", async t => {
  for (const url of ["http://localhost:8000/", "http://127.0.0.1/", "https://[::1]/", pages]) {
    const taskId = url === pages ? "my-field-task" : "";
    const { nodes: n, scripts, calls, connections } = open(t, { url, taskId });
    assert.equal(n.setup.hidden, true);
    const note = n.note.value + " Contact editor@example.org, studio 815.";
    input(n.note, note);
    policy(n, "selected");
    const preview = n.payload.textContent;
    assert.equal(preview, "scrap take 2 actually keep take 2 picture and use take 1 audio");
    assert.deepEqual(scripts, []);
    await n.suggest.onclick();
    assert.equal(calls[0].input, preview);
    assert.equal(calls[0].options.json, true);
    assert.equal(calls[0].options.maxTokens, 160);
    assert.equal(n.pair.hidden, false);
    assert.match(n.pair.textContent, /Picture · Take 02.*Audio · Take 01/);
    assert.equal(n.hold["aria-pressed"], "true");
    assert.equal(n.note.value, note);
    policy(n, "allow");
    assert.equal(n.payload.textContent, note);
    await n.suggest.onclick();
    assert.equal(calls[1].input, note);
    assert.equal(n.count.textContent, "2 model calls");
    assert.equal(scripts.length, 1);
    assert.equal(connections.length, 1);
    assert.equal(connections[0].prewarm, false);
    if (taskId) assert.equal(connections[0].taskId, taskId);
    else assert.ok(n.command.textContent.includes(connections[0].task));
  }
});

test("unverified proposals, outages and busy pools leave the original note and tags usable", async t => {
  for (const reply of [undefined, new TypeError("offline"), { status: 429 }, { status: 503 }, { status: 403 },
    { ...good, neutralFallback: true }, { outputText: "take 2" }, { outputJson: { audio: 1, picture: "2" } },
    { outputJson: { audio: 3, picture: 2 } }, { outputJson: { audio: 12, picture: 2 } },
    { outputJson: { audio: 1, picture: 2, delete: true } }]) {
    const { nodes: n, calls } = open(t, { missingSDK: !reply, run() {
      if (reply instanceof Error || reply.status) throw reply;
      return reply;
    } });
    const note = n.note.value + " Do not use take 3 or take 12.";
    input(n.note, note);
    policy(n, "allow");
    await n.suggest.onclick();
    assert.equal(calls.length, reply ? 1 : 0);
    assert.equal(n.pair.hidden, true);
    assert.equal(n.note.value, note);
    assert.match(n.status.textContent, /by hand/);
    n.keep.onclick();
    assert.equal(data(n)[1].tag, "keep");
    assert.ok(n.suggest.disabled);
  }
  const { nodes: n } = open(t);
  policy(n, "allow");
  input(n.note, "Keep take 2.");
  await n.suggest.onclick();
  assert.ok(n.pair.hidden, "reject a real source absent from the note");
  n.log.children[0].onclick();
  n.scrap.onclick();
  n.log.children[1].onclick();
  input(n.note, "Use take 1 audio for take 2.");
  await n.suggest.onclick();
  assert.ok(n.pair.hidden, "reject a scrapped source");
});

test("an in-flight suggestion cannot overwrite a new note, take, local policy or manual tag", async t => {
  for (const change of [n => input(n.note, "hold"), n => n.add.onclick(), n => policy(n, "none"), n => n.keep.onclick()]) {
    let resolve;
    const { nodes: n, calls } = open(t, { run: () => new Promise(done => { resolve = done; }) });
    policy(n, "selected");
    const pending = n.suggest.onclick();
    await new Promise(done => setImmediate(done));
    await n.suggest.onclick();
    assert.equal(calls.length, 1);
    change(n);
    assert.equal(calls[0].options.signal.aborted, true);
    const before = n.status.textContent;
    resolve(good);
    await pending;
    assert.equal(n.status.textContent, before);
    assert.ok(n.pair.hidden && n.suggest.disabled);
  }
});

test("CLI keeps planning offline and only adds outboundPolicy on request", () => {
  const tool = fileURLToPath(new URL("packages/4o2-cli/bin/4o2.mjs", root));
  function cli(...args) {
    const result = spawnSync(process.execPath, [tool, ...args], { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  }
  assert.match(cli("--version"), /^\d+\.\d+\.\d+$/);
  assert.equal(JSON.parse(read("packages/4o2-cli/package.json")).version, cli("--version"));
  const args = ["plan", "--need", "execute", "--target", "file", "--json"];
  const plan = JSON.parse(cli(...args));
  assert.equal(Object.hasOwn(plan, "outboundPolicy"), false);
  assert.equal(plan.network, false);
  assert.equal(plan.writes, false);
  for (const outboundPolicy of ["allow", "selected"]) {
    assert.deepEqual(JSON.parse(cli(...args, "--outbound", outboundPolicy)), { ...plan, outboundPolicy });
  }
  assert.equal(JSON.parse(cli(...args, "--outbound", "none")).decision, "blocked");
});

if (existsSync(new URL("workers/edge-app/public/4o2.mjs", companion))) {
  test("paired checkouts have compatible CLI runtime files", t => {
    // Report pending documentation and search metadata syncs in development.
    // The standalone release check requires exact matches for these files too.
    const dir = "packages/4o2-cli/";
    const differences = mirrorDifferences();
    const editorial = ["skills/4o2-connect/SKILL.md", dir + "README.md", dir + "package.json"];
    const bin = dir + "bin/4o2.mjs";
    const runtimeDiffs = differences.filter(path => !editorial.includes(path));
    if (runtimeDiffs.length) {
      // During mirror sync only the added static ask() matcher may differ.
      // The release check still requires identical bytes, including this line.
      assert.deepEqual(runtimeDiffs, [bin]);
      const previous = readFileSync(new URL(bin, companion), "utf8");
      const matcher = String.raw`\bO4O2\s*\.\s*ask\s*\(|`;
      assert.ok(read(bin).replace(matcher, "") === previous, "Unexpected CLI runtime difference");
    }
    if (differences.length) t.diagnostic("Sync before release: " + differences.join(", "));
    function runtime(base) {
      const { description, keywords, ...manifest } = JSON.parse(readFileSync(new URL(dir + "package.json", base), "utf8"));
      return manifest;
    }
    assert.deepEqual(runtime(root), runtime(companion));
  });

  test("the companion SDK verifies the starter proposal and supplies fresh operation IDs", async t => {
    const { delegate } = await import(new URL("workers/edge-app/public/4o2.mjs", companion));
    const { nodes: n, calls } = open(t, { delegate });
    policy(n, "selected");
    await n.suggest.onclick();
    assert.equal(n.pair.hidden, false);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].input, n.payload.textContent);
    assert.match(calls[0].options.operationId, /^[0-9a-f-]{36}$/);
  });
}

test("the field log reports local, pool and fallback sources including wrapped SDK errors", async t => {
  for (const [reply, expected] of [
    [good, "shared-pool"], [{ ...good, source: "local-ollama" }, "local-ollama"],
    [{ ...good, source: "fallback" }, "fallback"],
    [{ status: 413 }, "fallback · 413"], [{ status: 429 }, "fallback · 429"],
  ]) {
    // The SDK resolves a rejected run as a fallback decision with an error.
    const delegate = options => {
      const flow = mockDelegate(options);
      return { ...flow, step: observation => flow.step(observation).catch(error => ({ status: "fallback", error })) };
    };
    const { nodes: n, calls } = open(t, { delegate, run() {
      if (reply.status) throw reply;
      return reply;
    } });
    const note = n.note.value;
    policy(n, "allow");
    await n.suggest.onclick();
    assert.ok(n.status.textContent.startsWith(expected));
    assert.equal(n.pair.hidden, expected.startsWith("fallback"));
    assert.equal(n.note.value, note);
    assert.equal(calls.length, 1);
  }
});
