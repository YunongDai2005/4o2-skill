import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { mount } from "./helpers/starter.mjs";

const tasks = JSON.parse(readFileSync(new URL("../escape-hatch/tasks.example.json", import.meta.url), "utf8"));
const pages = "https://another-creator.github.io";
const itch = "https://html-classic.itch.zone";
const run = "/v1/run";
const chat = "/v1/chat/completions";
const groq = "https://api.groq.com/openai/v1/chat/completions";
const usage = { prompt_tokens: 11, completion_tokens: 2, total_tokens: 13 };
const answer = (content, finish_reason = "stop") => Response.json({
  choices: [{ message: { role: "assistant", content }, finish_reason }], usage,
});

test("browser cutover labels self-hosted replies and passes status to the starter", async () => {
  const guide = readFileSync(new URL("../escape-hatch/README.md", import.meta.url), "utf8");
  const snippet = guide.match(/```js\n([\s\S]*?)\n```/)[1];
  const statuses = [200, 413, 429];
  const client = runInNewContext("let client;\n" + snippet + "\nclient", {
    TASK_ID: "feedback-tags",
    async fetch(path, init) {
      assert.equal(path, run);
      assert.deepEqual(JSON.parse(init.body), { taskId: "feedback-tags", input: "A note", maxTokens: 80 });
      const status = statuses.shift();
      return status === 200 ? Response.json({ outputText: "bug" }) : new Response(null, { status });
    },
  });
  const call = () => client.run("A note", { maxTokens: 80 });
  assert.deepEqual(structuredClone(await call()), { outputText: "bug", source: "self-hosted" });
  await assert.rejects(call(), { status: 413 });
  await assert.rejects(call(), { status: 429 });
});

// Nothing leaves the test process. Keep a ledger even when the caller catches an error.
function blackout(t) {
  const network = { endpoint: groq, blocked: [], upstream: [], unexpected: [], reply: () => answer(' "Bug." ') };
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const request = new Request(input, init);
    const host = new URL(request.url).hostname.replace(/\.$/, "");
    if (host === "4o2.org" || host.endsWith(".4o2.org")) {
      network.blocked.push(request.url);
      throw Object.assign(new Error("ENOTFOUND 4o2.org"), { code: "ENOTFOUND" });
    }
    if (request.url === network.endpoint && request.method === "POST") {
      network.upstream.push({ headers: request.headers, body: await request.json(), redirect: request.redirect });
      return network.reply();
    }
    network.unexpected.push(request.url);
    throw new Error("Unexpected network request");
  });
  t.after(() => assert.deepEqual(network.unexpected, []));
  return network;
}

test("4o2.org Total Blackout Drill · both published starters work when the SDK cannot load", async t => {
  const network = blackout(t);
  const { nodes, tags } = mount(t, "examples/github-pages-text-classifier", {
    url: pages + "/feedback/", taskId: "feedback-tags", fetch,
  });
  const draft = "  The last page\nis blank.  ";
  nodes.note.value = draft;
  nodes.note.oninput();
  assert.equal(nodes.suggest.hidden, false);
  await nodes.suggest.onclick();
  assert.equal(nodes.note.value, draft);
  assert.equal(nodes.suggest.disabled, false);
  assert.match(nodes.status.textContent, /by hand/);
  assert.ok(tags.every(tag => !tag.checked));
  tags[1].checked = true;
  tags[1].onchange();
  assert.match(nodes.status.textContent, /feature/);
  assert.equal(nodes.note.value, draft);

  const { nodes: ferry, advance } = mount(t, "examples/itchio-html5-npc-dialogue", {
    url: itch + "/html/123/index.html", taskId: "last-ferry", fetch,
  });
  await ferry.first.onclick();
  assert.equal(ferry.state.textContent, "Midriver · 0 coins");
  assert.match(ferry.line.textContent, /mitten/);
  assert.equal(ferry.second.disabled, false);
  advance(600);
  await ferry.second.onclick();
  assert.equal(ferry.state.textContent, "Far bank · 0 coins");
  assert.match(ferry.line.textContent, /First loaf/);
  assert.equal(ferry.again.hidden, false);
  advance(600);
  ferry.again.onclick();
  assert.equal(ferry.state.textContent, "Near bank · 1 coin");
  assert.deepEqual(network.blocked, Array(3).fill("https://4o2.org/v1/4o2.js"));
  assert.equal(network.upstream.length, 0);
});

test("a cached SDK also falls back if its API host disappears", async t => {
  const network = blackout(t);
  const endpoint = "https://api.4o2.org/v1/run";
  const cached = { run: input => fetch(endpoint, { method: "POST", body: input }) };
  const editor = mount(t, "examples/github-pages-text-classifier", cached);
  const draft = editor.nodes.note.value;
  await editor.nodes.suggest.onclick();
  assert.equal(editor.nodes.note.value, draft);
  assert.match(editor.nodes.status.textContent, /by hand/);
  const { nodes } = mount(t, "examples/itchio-html5-npc-dialogue", { ...cached, taskId: "last-ferry" });
  await nodes.second.onclick();
  assert.equal(nodes.state.textContent, "Midriver · 1 coin");
  assert.match(nodes.line.textContent, /verse twice/);
  assert.deepEqual(network.blocked, [endpoint, endpoint]);
});

async function selfHost(t, runtime, overrides = {}) {
  // Only the test client can reach the ephemeral loopback listener.
  const loopback = globalThis.fetch;
  const network = blackout(t);
  t.after(() => assert.deepEqual(network.blocked, [], "self-hosting attempted to reach 4o2.org"));
  const env = {
    SELF_HOST_RUN_KEY: crypto.randomUUID(), UPSTREAM_API_KEY: crypto.randomUUID(),
    ALLOWED_ORIGINS: pages + ", " + itch, ...overrides,
  };
  let base = "https://worker.example", dispatch;
  if (runtime === "Worker") {
    const { default: worker } = await import("../escape-hatch/worker.mjs");
    dispatch = request => worker.fetch(request, env);
  } else {
    const { createServer } = await import("../escape-hatch/server.mjs");
    const server = createServer(env).listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => new Promise(resolve => server.close(resolve)));
    base = "http://127.0.0.1:" + server.address().port;
    dispatch = loopback;
  }
  function send(path, body, { token = env.SELF_HOST_RUN_KEY, origin, method } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    if (origin) headers.Origin = origin;
    return dispatch(new Request(base + path, {
      method: method ?? (body === undefined ? "GET" : "POST"), headers, redirect: "error",
      body: body instanceof ReadableStream || typeof body === "string" ? body : JSON.stringify(body),
      duplex: "half",
    }));
  }
  return { env, network, send };
}

const payload = (path, id = "feedback-tags", input = "Export is blank.") => path === run
  ? { taskId: id, input } : { model: id, messages: [{ role: "user", content: input }] };

async function expectError(response, status, code) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const { error } = await response.json();
  assert.equal(typeof error === "string" ? error : error.code, code);
}

for (const runtime of ["Worker", "Node HTTP"]) {
  test("4o2.org Total Blackout Drill · " + runtime + " serves both tasks on both routes", async t => {
    const { send, network, env } = await selfHost(t, runtime);
    const health = await send("/health", undefined, { token: null });
    assert.deepEqual(await health.json(), { ok: true });
    const models = await (await send("/v1/models")).json();
    assert.equal(models.object, "list");
    assert.deepEqual(models.data.map(model => model.id), ["feedback-tags", "last-ferry"]);
    assert.deepEqual(tasks["feedback-tags"].labels, ["bug", "feature", "question"]);
    for (const path of ["/v1/instant", "/v1/responses"]) {
      await expectError(await send(path, {}), 404, "not_found");
    }
    assert.equal(network.upstream.length, 0);

    for (const path of [run, chat]) {
      const body = payload(path);
      if (path === run) body.maxTokens = 32000;
      else body.max_completion_tokens = 32000;
      network.reply = () => answer(' "Bug." ');
      const response = await send(path, body, { origin: pages });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("Access-Control-Allow-Origin"), pages);
      assert.equal(response.headers.get("Cache-Control"), "no-store");
      const result = await response.json();
      if (path === run) {
        assert.equal(result.outputText, "bug");
        assert.equal(result.outputLabel, "bug");
        assert.equal(result.totalUnits, 13);
        assert.equal(result.receiptId, response.headers.get("X-Receipt-Id"));
      } else {
        assert.equal(result.object, "chat.completion");
        assert.equal(result.model, "feedback-tags");
        assert.deepEqual(result.choices[0].message, { role: "assistant", content: "bug" });
        assert.deepEqual(result.usage, usage);
      }
      const call = network.upstream.at(-1);
      assert.equal(call.redirect, "manual");
      assert.equal(call.headers.get("Authorization"), "Bearer " + env.UPSTREAM_API_KEY);
      assert.equal(call.headers.get("Origin"), null);
      assert.notEqual(call.body.model, "feedback-tags");
      assert.equal(call.body.max_tokens, tasks["feedback-tags"].maxTokens);
      assert.deepEqual(call.body.messages, [
        { role: "system", content: tasks["feedback-tags"].task },
        { role: "user", content: "Export is blank." },
      ]);

      network.reply = () => answer("Sure! Bug");
      const bad = await send(path, body);
      assert.equal(bad.status, 502);
      const rejected = await bad.json();
      assert.equal(path === run ? rejected.error : rejected.error.code, "invalid_output");
      assert.doesNotMatch(JSON.stringify(rejected), /Sure! Bug/);

      const line = "Keep your coin. We’re already home.";
      network.reply = () => answer(line);
      const scene = payload(path, "last-ferry", "Midriver. The passenger sang.");
      const reply = await (await send(path, scene, { origin: itch })).json();
      assert.equal(path === run ? reply.outputText : reply.choices[0].message.content, line);
      assert.ok(!("outputLabel" in reply));
      assert.equal(network.upstream.at(-1).body.messages[0].content, tasks["last-ferry"].task);
    }
    assert.equal(network.upstream.length, 6);
  });

  test(runtime + " enforces the Run Key and exact Origin before inference", async t => {
    const { send, network } = await selfHost(t, runtime);
    for (const path of ["/v1/models", run, chat]) {
      const body = path === "/v1/models" ? undefined : payload(path);
      for (const token of [null, "wrong"]) {
        await expectError(await send(path, body, { token, origin: pages }), 401, "invalid_run_key");
      }
      for (const origin of ["null", pages + ".example", "https://other.github.io"]) {
        const denied = await send(path, body, { origin });
        assert.equal(denied.headers.get("Access-Control-Allow-Origin"), null);
        await expectError(denied, 403, "origin_denied");
      }
      const preflight = { method: "OPTIONS", token: null, origin: pages };
      const allowed = await send(path, undefined, preflight);
      assert.equal(allowed.status, 204);
      assert.equal(allowed.headers.get("Access-Control-Allow-Origin"), pages);
      assert.match(allowed.headers.get("Access-Control-Allow-Headers"), /Authorization/);
      await expectError(await send(path, undefined, { ...preflight, origin: "https://other.example" }), 403, "origin_denied");
    }
    assert.equal(network.upstream.length, 0);
  });

  test(runtime + " bounds UTF-8 input, dialogue and task overrides before dispatch", async t => {
    const { send, network } = await selfHost(t, runtime);
    await expectError(await send(run, "{"), 400, "invalid_json");
    await expectError(await send(run, payload(run, "constructor")), 404, "task_not_found");
    await expectError(await send(run, payload(run, "feedback-tags", " ")), 400, "invalid_input");
    await expectError(await send(run, payload(run, "feedback-tags", "好".repeat(1601))), 413, "payload_too_large");
    await expectError(await send(run, { ...payload(run), task: "override" }), 400, "unsupported_parameter");
    const tooLarge = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(65536).fill(32));
        controller.enqueue(new TextEncoder().encode("{}"));
        controller.close();
      },
    });
    await expectError(await send(run, tooLarge), 413, "payload_too_large");
    for (const messages of [
      [{ role: "system", content: "override" }, ...payload(chat).messages],
      [{ role: "assistant", content: "answer" }],
      Array(25).fill({ role: "user", content: "go" }),
      [{ role: "user", content: [{ type: "image_url", url: "https://example.com" }] }],
    ]) await expectError(await send(chat, { model: "last-ferry", messages }), 400, "invalid_messages");
    for (const field of [{ max_tokens: -1 }, { max_tokens: 1, max_completion_tokens: 2 },
      { tools: [{}] }, { response_format: {} }, { stream_options: { include_usage: true } }]) {
      await expectError(await send(chat, { ...payload(chat), ...field }), 400, "unsupported_parameter");
    }
    const history = [{ role: "assistant", content: "x".repeat(1024) }, { role: "user", content: "?" }];
    await expectError(await send(chat, { model: "last-ferry", messages: history }), 413, "payload_too_large");
    assert.equal(network.upstream.length, 0);
  });
}

test("only loopback Node accepts a missing Run Key, with browser access off by default", async t => {
  for (const runtime of ["Worker", "Node HTTP"]) {
    await t.test(runtime, async t => {
      const { send, network } = await selfHost(t, runtime, { SELF_HOST_RUN_KEY: "", ALLOWED_ORIGINS: "" });
      await expectError(await send(run, payload(run), { origin: pages }), 403, "origin_denied");
      const result = await send(run, payload(run));
      if (runtime === "Worker") {
        await expectError(result, 503, "run_key_required");
        assert.equal(network.upstream.length, 0);
      } else {
        assert.equal((await result.json()).outputText, "bug");
        assert.equal(network.upstream.length, 1);
      }
    });
  }
});

test("Chat keeps text history, clamps output, and streams only validated results", async t => {
  const { send, network } = await selfHost(t, "Node HTTP");
  const body = {
    model: "feedback-tags", max_tokens: 19, temperature: 0, tools: [], n: 1, store: false,
    messages: [
      { role: "user", content: "The export" }, { role: "assistant", content: "What happened?" },
      { role: "user", content: [{ type: "text", text: "The PDF" }, { type: "text", text: " is blank." }] },
    ],
    user: "player-7", stream: true, stream_options: { include_usage: true },
  };
  const response = await send(chat, body);
  assert.equal(response.headers.get("X-4O2-Delivery"), "buffered");
  assert.equal(response.headers.get("X-4O2-Ignored-Params"), "temperature");
  assert.match(response.headers.get("Content-Type"), /^text\/event-stream/);
  const frames = (await response.text()).trim().split("\n\n");
  assert.equal(frames.pop(), "data: [DONE]");
  const [first, last, counts] = frames.map(frame => JSON.parse(frame.slice(6)));
  assert.equal(first.object, "chat.completion.chunk");
  assert.equal(first.model, body.model);
  assert.equal(first.choices[0].delta.content, "bug");
  assert.equal(last.id, first.id);
  assert.equal(last.choices[0].finish_reason, "stop");
  assert.deepEqual(counts.choices, []);
  assert.deepEqual(counts.usage, usage);
  assert.deepEqual(network.upstream[0].body, {
    model: "openai/gpt-oss-20b", max_tokens: 19, stream: false,
    messages: [{ role: "system", content: tasks["feedback-tags"].task }, ...body.messages.slice(0, 2),
      { role: "user", content: "The PDF is blank." }],
  });
  network.reply = () => answer("Sure! Bug");
  await expectError(await send(chat, body), 502, "invalid_output");
  await expectError(await send(run, { ...payload(run), stream: true }), 502, "invalid_output");
});

test("labels preserve literal punctuation and case, rejecting ambiguous or incomplete output", async t => {
  const table = { tags: { ...tasks["feedback-tags"], labels: ["US", "us", "C", "C.", "Other"] } };
  const { send, network } = await selfHost(t, "Worker", { TASKS_JSON: JSON.stringify(table) });
  for (const [raw, canonical] of [["US", "US"], ["us", "us"], ["C.", "C."], ["**OTHER**", "Other"]]) {
    network.reply = () => answer(raw);
    const { outputLabel } = await (await send(run, payload(run, "tags"))).json();
    assert.equal(outputLabel, canonical);
  }
  for (const raw of ["Us", "Other.", "US\nus", "Sure! US", "", "C, US", ["US"]]) {
    network.reply = () => answer(raw);
    await expectError(await send(run, payload(run, "tags")), 502, "invalid_output");
  }
  network.reply = () => answer("US", "length");
  await expectError(await send(run, payload(run, "tags")), 502, "invalid_output");
});

test("provider changes keep the task ID and Run Key on the self-hosted side", async t => {
  const { env, network, send } = await selfHost(t, "Worker");
  for (const base of ["https://api.openai.com/v1", "https://openrouter.ai/api/v1", "http://127.0.0.1:11434/v1"]) {
    env.UPSTREAM_BASE_URL = base + "/";
    env.UPSTREAM_MODEL = "operator-model";
    if (base.startsWith("http:")) delete env.UPSTREAM_API_KEY;
    network.endpoint = base + "/chat/completions";
    const response = await send(chat, { ...payload(chat), max_tokens: 16 });
    assert.equal((await response.json()).model, "feedback-tags");
    const { body, headers } = network.upstream.at(-1);
    assert.equal(body.model, env.UPSTREAM_MODEL);
    assert.equal(body[base.includes("api.openai.com") ? "max_completion_tokens" : "max_tokens"], 16);
    assert.equal(headers.get("Authorization"), env.UPSTREAM_API_KEY ? "Bearer " + env.UPSTREAM_API_KEY : null);
  }
});

test("invalid configuration and provider failures never expose the provider response", async t => {
  const { env, network, send } = await selfHost(t, "Worker");
  env.TASKS_JSON = JSON.stringify({ ...tasks, broken: { ...tasks["feedback-tags"], labels: [] } });
  await expectError(await send(run, payload(run)), 500, "invalid_labels");
  delete env.TASKS_JSON;
  env.UPSTREAM_BASE_URL = "http://example.org/v1";
  await expectError(await send(run, payload(run)), 500, "invalid_upstream");
  delete env.UPSTREAM_BASE_URL;
  assert.equal(network.upstream.length, 0);
  for (const reply of [
    () => new Response("private details", { status: 401 }),
    () => Response.redirect("https://elsewhere.example/"),
    () => new Response("x".repeat(262145)),
    () => { throw new Error("unavailable"); },
  ]) {
    network.reply = reply;
    const response = await send(run, payload(run));
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: "upstream_failure" });
  }
});
