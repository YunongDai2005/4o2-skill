import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { createContext, runInContext } from "node:vm";

const html = readFileSync(new URL("../examples/00-five-line-quickstart.html", import.meta.url), "utf8");
const sdk = new URL("../../4o2/workers/edge-app/public/4o2.js", import.meta.url);
const origins = ["http://localhost:8000", "https://reader.github.io"];
const task = "Summarize the note in one concise sentence.";

function page(origin, O4O2, fetch) {
  const nodes = Object.fromEntries([...html.matchAll(/\bid="(\w+)"/g)].map(([, id]) =>
    [id, { value: "", textContent: "", appendChild() {}, focus() { this.focused = true; } }]));
  nodes.note.value = html.match(/<textarea[^>]*>([^<]*)<\/textarea>/)[1];
  const document = {
    getElementById: id => nodes[id],
    querySelector: selector => nodes[selector.slice(1)],
    createElement: () => ({ style: {} }),
  };
  const browser = createContext({
    location: new URL(origin + "/notes/"), document, O4O2, fetch,
    AbortController, AbortSignal, crypto, TextEncoder, TextDecoder, URL, Request, Response, Headers,
    setTimeout, clearTimeout, btoa, atob, structuredClone, DOMException,
  });
  browser.window = browser;
  if (fetch) runInContext(readFileSync(sdk, "utf8"), browser);
  runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], browser);
  return nodes;
}

for (const origin of origins) {
  test(origin + " uses ask for blank IDs, preserves the whole note and reuses the pinned client", async () => {
    const drafts = [], connections = [], runs = [];
    const n = page(origin, {
      ask(instruction, input) {
        drafts.push({ instruction, input });
        return { outputText: "Draft", source: "shared-pool" };
      },
      connect(id) {
        connections.push(id);
        return { run(input) {
          runs.push({ id, input });
          return { outputJson: { summary: "Pinned" }, source: "local-ollama" };
        } };
      },
    });
    assert.doesNotMatch(html, /<textarea[^>]*maxlength/i);
    assert.deepEqual([drafts, connections, runs], [[], [], []]);
    n.task.value = "  ";
    n.note.value = "  ";
    await n.run.onclick();
    assert.ok(n.note.focused);
    const exact = "  " + "x".repeat(4093) + "🌿";
    n.note.value = exact;
    await n.run.onclick();
    assert.equal(n.output.textContent, "Draft");
    assert.equal(n.source.textContent, "shared-pool");
    const long = exact + "!";
    n.note.value = long;
    await n.run.onclick();
    assert.match(n.output.textContent, /Shorten.*4,096.*task ID/);
    assert.equal(n.source.textContent, "");
    assert.equal(n.note.value, long);
    assert.deepEqual(drafts, [{ instruction: task, input: exact }]);
    assert.deepEqual(connections, []);
    for (const id of [" first ", "first", "second"]) {
      n.task.value = id;
      await n.run.onclick();
      assert.equal(n.output.textContent, "Pinned");
      assert.equal(n.source.textContent, "local-ollama");
    }
    assert.deepEqual(connections, ["first", "second"]);
    assert.deepEqual(runs, ["first", "first", "second"].map(id => ({ id, input: long })));
    n.task.value = "";
    n.note.value = "One. Two.";
    await n.run.onclick();
    assert.equal(n.output.textContent, "Draft");
    n.preview.onclick();
    assert.equal(n.output.textContent, "One.");
    assert.equal(n.source.textContent, "local");
    assert.equal(drafts.length, 2);
    assert.equal(runs.length, 3);
  });

  if (existsSync(sdk)) test(origin + " signs Instant and pinned Run with the companion SDK, without setup", async () => {
    const requests = [];
    const n = page(origin, undefined, async (url, init) => {
      requests.push(new Request(url, init));
      return Response.json({ outputText: "One sentence." });
    });
    for (const [id, path] of [["", "/v1/instant"], ["public-notes", "/v1/run"]]) {
      n.task.value = id;
      await n.run.onclick();
      assert.equal(n.output.textContent, "One sentence.");
      assert.equal(n.source.textContent, "shared-pool");
      assert.equal(requests.length, 1);
      const req = requests.shift();
      assert.equal(req.url, "https://4o2.org" + path);
      assert.equal(req.method, "POST");
      const { proof, payload } = await req.json();
      assert.equal(proof.split(".").length, 3);
      const data = JSON.parse(Buffer.from(payload, "base64url"));
      assert.equal(data.input, n.note.value);
      assert.equal(data.task, id ? undefined : task);
      assert.equal(data.taskId, id || undefined);
    }
  });
}

test("draft failures preserve input, identify size and quota errors and keep preview usable", async () => {
  for (const [error, hint] of [
    [{ status: 413 }, /413.*Shorten/],
    [{ status: 429, retryAfterSeconds: 15 }, /429.*15 seconds/],
    [{ code: "access_denied" }, /Canceled/],
    [undefined, /unavailable/],
  ]) {
    let calls = 0;
    const n = page(origins[1], error && { async ask() { calls++; throw error; } });
    const note = n.note.value = "字".repeat(3000);
    await n.run.onclick();
    assert.match(n.output.textContent, hint);
    assert.equal(n.note.value, note);
    assert.equal(n.run.disabled, false);
    assert.equal(n.preview.disabled, false);
    n.preview.onclick();
    assert.equal(n.source.textContent, "local");
    assert.equal(calls, error ? 1 : 0);
  }
});

test("a pending draft runs once and fallback text cannot pass for a shared-pool result", async () => {
  let resolve, calls = 0;
  const n = page(origins[1], { ask() { calls++; return new Promise(done => { resolve = done; }); } });
  const pending = n.run.onclick();
  assert.ok(n.run.disabled && n.preview.disabled);
  assert.equal(n.output.textContent, "");
  await n.run.onclick();
  resolve({ outputText: "Written line", source: "fallback" });
  await pending;
  assert.equal(calls, 1);
  assert.equal(n.source.textContent, "fallback");
  assert.equal(n.output.textContent, "Written line");
});
