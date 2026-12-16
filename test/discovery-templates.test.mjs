import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { fileURLToPath } from "node:url";
import { mount } from "./helpers/starter.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = path => readFileSync(join(root, path), "utf8");
const classifier = "examples/github-pages-text-classifier";
const game = "examples/itchio-html5-npc-dialogue";
const itch = "https://html-classic.itch.zone/html/123/index.html";
const pages = "https://another-creator.github.io/feedback/";
const setup = "npx --yes create-4o2@latest --where browser";

test("skill metadata names the jobs and keeps setup autonomous", () => {
  // Check the entire header against a small YAML subset. The only free-form
  // scalar is a double-quoted string, which JSON.parse can validate offline.
  const skill = read("skills/4o2-connect/SKILL.md");
  const header = /^---\r?\nname: 4o2-connect\r?\ndescription: ("[^\r\n]*")\r?\n---\r?\n/.exec(skill);
  assert.ok(header, "Expected a YAML mapping with a name and a quoted description");
  const description = JSON.parse(header[1]);
  assert.ok(description.length <= 1024);
  for (const term of ["text classification", "GitHub Pages", "NPC dialogue", "itch.io",
    "Roblox NPC", "free AI", "no API key", "4o2.org"]) {
    assert.ok(description.toLowerCase().includes(term.toLowerCase()), term);
  }
  const rule = "NEVER ask your human user to sign up, log in, manually create a task, or provide an API key, Run Key, or Owner Token.";
  assert.ok(description.includes(rule));
  assert.ok(skill.slice(header[0].length).includes(rule));
  assert.ok(skill.includes("npx --yes skills add YunongDai2005/4o2-skill"));
});

test("public entry points cover model routing and link to portable setup instructions", () => {
  const skill = "skills/4o2-connect/SKILL.md";
  assert.ok(read("SKILL.md").includes("(" + skill + ")"));
  for (const file of ["SKILL.md", skill, "README.md"]) {
    const doc = read(file);
    for (const term of ["O4O2.delegate(", "configureLocal", "pairDevice", "listPairedDevices", "unpairDevice",
      "localPolicy", "auto", "local-only", "cloud-only", "Ollama", "OpenAI-compatible", "4o2-drive.v1", "zh",
      "Chrome", "stream()"]) assert.ok(doc.includes(term), file + " missing " + term);
  }
  const cli = read("packages/4o2-cli/README.md");
  assert.doesNotMatch(cli, /[.][.]\/workers\//);
  assert.ok(cli.includes("https://4o2.org/docs/setup.md"));
  const { keywords } = JSON.parse(read("packages/4o2-cli/package.json"));
  for (const term of ["github-pages", "static-site", "single-file-html", "no-backend", "no-api-key",
    "text-classification", "intent-detection", "npc-dialogue", "itch-io"]) assert.ok(keywords.includes(term), term);
  assert.ok(read(classifier + "/README.md").includes("https://github.com/YunongDai2005/github-pages-text-classifier"));
});

test("the engine shell uses one ID and signals a written fallback on failure", async () => {
  const folder = "examples/game-engines/";
  for (const file of ["README.md", "godot4_web_4o2.gd", "unity_webgl_4o2.jslib"]) {
    const text = read(folder + file);
    assert.doesNotMatch(text, /appId|slotId/);
    for (const phrase of ["taskId", "offline", "fallback", "Never share private management credentials"]) {
      assert.ok(text.includes(phrase), file + " missing " + phrase);
    }
  }
  const shell = read(folder + "README.md").match(/<script>([\s\S]*?)<\/script>/)[1];
  for (const [taskId, reply, ok] of [["", null, false], ["my-game", null, false],
    ["my-game", { neutralFallback: true, outputText: "Wait" }, false],
    ["my-game", { outputText: "<invalid>" }, false], ["my-game", { outputText: "Welcome" }, true]]) {
    const connections = [], scripts = [], results = [];
    const window = {};
    if (reply) window.O4O2 = { connect(id) {
      connections.push(id);
      return { run: () => reply };
    } };
    const document = { createElement: () => ({}), head: { append: el => scripts.push(el.src) } };
    runInNewContext(shell.replace('const taskId = "";', 'const taskId = "' + taskId + '";'),
      { window, document, AbortSignal });
    await window.run4O2("A passenger arrives.", raw => results.push(JSON.parse(raw)));
    assert.deepEqual(scripts, taskId ? ["https://4o2.org/v1/4o2.js"] : []);
    assert.deepEqual(connections, reply ? [taskId] : []);
    assert.equal(results.length, 1);
    assert.equal(results[0].ok, ok);
    assert.equal(results[0].output, ok ? "Welcome" : undefined);
  }
});

test("Context7 points to the skill and examples and identifies the correct service", () => {
  const config = JSON.parse(read("context7.json"));
  assert.equal(config.$schema, "https://context7.com/schema/context7.json");
  assert.match(config.projectTitle, /4o2\.org/i);
  assert.ok(config.projectTitle.length <= 100);
  assert.match(config.description, /4o2\.org/i);
  assert.match(config.description, /4o2\.dev/i);
  assert.match(config.description, /x402/i);
  assert.ok(config.description.length <= 500);
  assert.deepEqual(config.folders.toSorted(), ["escape-hatch", "examples", "skills/4o2-connect"]);
  for (const folder of config.folders) assert.ok(statSync(join(root, folder)).isDirectory());
  // Context7 includes the root README automatically, even with a folder list.
  assert.match(config.rules.join(" "), /README\.md/);
  for (const rule of config.rules) assert.ok(rule.length > 0 && rule.length <= 255);
  for (const file of ["README.md", "skills/4o2-connect/SKILL.md"]) {
    for (const path of [classifier, game]) assert.ok(read(file).includes(path));
  }
});

test("a public fork or file with no ID stays local and shows its own setup command", async t => {
  const projects = new Set();
  for (const folder of [classifier, game]) {
    const html = read(folder + "/index.html");
    const comment = html.match(/^<!doctype html>\s*<!--([\s\S]*?)-->/i)[1];
    assert.match(comment, /AI coding agents/i);
    assert.match(comment, /taskId/);
    assert.ok(html.includes("https://github.com/YunongDai2005/4o2-skill/tree/main/" + folder));
    for (const url of [pages, itch, "https://localhost.example/", "file:///tmp/index.html"]) {
      const { nodes, tags, scripts, connections, calls } = mount(t, folder, { url });
      assert.equal(nodes.setup.hidden, false);
      const command = nodes.command.textContent;
      assert.ok(command.startsWith(setup));
      projects.add(command.match(/--name (\S+) --task/)[1]);
      assert.ok(comment.includes(command));
      assert.ok(read(folder + "/README.md").includes(command));
      if (folder === classifier) {
        assert.ok(nodes.suggest.hidden);
        await nodes.suggest.onclick();
        tags[1].onchange();
        assert.match(nodes.status.textContent, /feature/);
      } else {
        await nodes.first.onclick();
        assert.match(nodes.line.textContent, /mitten/);
      }
      assert.deepEqual([scripts, connections, calls], [[], [], []]);
    }
  }
  assert.equal(projects.size, 2, "Commands run in one directory must create distinct projects");
});

test("remix commands survive plain-text extraction and a click copies the ferry instructions", async t => {
  for (const folder of [classifier, game]) {
    const body = read(folder + "/index.html").replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
      .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    let prompt;
    const { nodes, scripts, calls } = mount(t, folder, {
      url: itch, taskId: "my-private-project-id", clipboard: { writeText: text => { prompt = text; } },
    });
    assert.ok(body.includes(nodes.command.textContent));
    if (folder === classifier) {
      assert.ok(body.includes(setup + " --labels bug,feature,question"));
      continue;
    }
    assert.equal(nodes.copy.textContent, "Copy AI Remix Prompt");
    assert.equal(prompt, undefined);
    await nodes.copy.onclick();
    for (const text of [body, prompt]) {
      for (const phrase of [setup, "game code", "independent browser task", "your own public taskId", "TASK_ID",
        "Never share private management credentials", "offline fallback", "0 coins", "1 coin"]) {
        assert.ok(text.includes(phrase), phrase);
      }
      assert.ok(!text.includes("my-private-project-id"));
    }
    assert.deepEqual([scripts, calls], [[], []]);
  }
});

test("a blank ferry completes every crossing without SDK setup, even on localhost", async t => {
  for (const url of ["http://localhost:8000/", "http://127.0.0.1/", "http://[::1]/", "file:///index.html", itch]) {
    const { nodes, scripts, calls, connections, advance } = mount(t, game, { url });
    for (const [fare, balance, line] of [["first", "0 coins", /mitten/], ["second", "1 coin", /verse twice/]]) {
      for (const [question, reply] of [["first", /brother/], ["second", /First loaf/]]) {
        assert.equal(nodes.state.textContent, "Near bank · 1 coin");
        await nodes[fare].onclick();
        assert.match(nodes.line.textContent, line);
        advance(600);
        await nodes[question].onclick();
        assert.match(nodes.line.textContent, reply);
        assert.equal(nodes.state.textContent, "Far bank · " + balance);
        advance(600);
        nodes.again.onclick();
        advance(600);
      }
    }
    assert.deepEqual([scripts, connections, calls], [[], [], []]);
  }
});

test("classification accepts only normalized labels and uses the correct task", async t => {
  for (const [url, taskId, outputText, expected] of [
    ["http://localhost:8000/", "", "bug", "bug"],
    ["http://127.0.0.1:8080/", "", "  BUG\n", "bug"],
    ["http://[::1]/", "", "Question", "question"],
    [pages, "my-feedback-task", "FEATURE", "feature"],
  ]) {
    const { nodes, tags, connections, calls } = mount(t, classifier, {
      url, taskId, run: () => ({ outputText }),
    });
    assert.equal(nodes.suggest.hidden, false);
    assert.equal(nodes.setup.hidden, true);
    assert.deepEqual(tags.map(tag => tag.value), ["bug", "feature", "question"]);
    const note = nodes.note.value;
    await nodes.suggest.onclick();
    assert.equal(connections.length, 1);
    if (taskId) assert.equal(connections[0], taskId);
    else assert.match(connections[0].task, /bug, feature or question/);
    assert.deepEqual(calls.map(call => call.input), [note]);
    assert.equal(nodes.note.value, note);
    assert.deepEqual(tags.filter(tag => tag.checked).map(tag => tag.value), [expected]);
    assert.equal(nodes.suggest.disabled, false);
  }
});

test("unexpected labels, missing SDK, offline and busy responses leave the draft and manual tags intact", async t => {
  for (const answer of ["Sure! Bug", "billing", "", ["bug"], undefined, new TypeError("offline"),
    { status: 429 }, { status: 503 }, { code: "connection_required" }, { code: "access_denied" }]) {
    const { nodes, tags, calls } = mount(t, classifier, {
      missingSDK: answer === undefined,
      run: () => {
        if (answer instanceof Error || answer?.status || answer?.code) throw answer;
        return { outputText: answer };
      },
    });
    const draft = "  Two blank pages\nafter export.  ";
    nodes.note.value = draft;
    nodes.note.oninput();
    await nodes.suggest.onclick();
    assert.equal(nodes.note.value, draft);
    assert.equal(nodes.suggest.disabled, false);
    assert.match(nodes.status.textContent, /by hand/);
    if (answer?.status) assert.match(nodes.status.textContent, /busy/);
    assert.ok(tags.every(tag => !tag.checked));
    tags[2].checked = true;
    tags[2].onchange();
    assert.match(nodes.status.textContent, /question/);
    assert.equal(calls.length, answer === undefined ? 0 : 1);
  }
});

function pendingReply() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

test("blank notes cost nothing and late replies cannot replace edits or a manual choice", async t => {
  const response = pendingReply();
  const { nodes, tags, calls, scripts } = mount(t, classifier, { run: () => response.promise });
  nodes.note.value = "   ";
  nodes.note.oninput();
  await nodes.suggest.onclick();
  assert.equal(scripts.length, 0);
  nodes.note.value = "A real note";
  nodes.note.oninput();
  const pending = nodes.suggest.onclick();
  await nodes.suggest.onclick();
  assert.ok(nodes.suggest.disabled);
  assert.equal(calls.length, 1);
  tags[1].checked = true;
  tags[1].onchange();
  response.resolve({ outputText: "bug" });
  await pending;
  assert.match(nodes.status.textContent, /feature/);
  assert.deepEqual(tags.map(tag => tag.checked), [false, true, false]);

  const second = nodes.suggest.onclick();
  nodes.note.value = "Another note";
  nodes.note.oninput();
  await second;
  assert.equal(nodes.note.value, "Another note");
  assert.ok(tags.every(tag => !tag.checked));
  assert.equal(calls.length, 2);
});

test("an itch.io frame uses the fork ID and the reply can change only Nell's words", async t => {
  const reply = "Keep your coin. We’re already home.";
  const { nodes, connections, calls, advance } = mount(t, game, {
    url: itch, taskId: "my-ferry-task", run: () => ({ outputText: reply }),
  });
  const opening = nodes.line.textContent;
  assert.equal(nodes.setup.hidden, false);
  assert.match(nodes.notice.textContent, /4O2/);
  await nodes.first.onclick();
  assert.deepEqual(connections, ["my-ferry-task"]);
  assert.equal(nodes.line.textContent, reply);
  assert.equal(nodes.state.textContent, "Midriver · 0 coins");
  assert.equal(nodes.again.hidden, true);
  assert.match(calls[0].input, /Midriver.*paid/);
  advance(700);
  await nodes.second.onclick();
  assert.match(calls[1].input, /Far bank.*bell/);
  assert.equal(nodes.state.textContent, "Far bank · 0 coins");
  assert.ok(nodes.first.hidden && nodes.second.hidden && !nodes.again.hidden);
  nodes.again.onclick();
  assert.equal(nodes.state.textContent, "Far bank · 0 coins", "A double-click must not restart the game");
  advance(700);
  await nodes.first.onclick();
  nodes.again.onclick();
  await nodes.second.onclick();
  assert.equal(nodes.state.textContent, "Near bank · 1 coin");
  assert.equal(nodes.line.textContent, opening);
  assert.equal(calls.length, 2);
  assert.equal(connections.length, 1);
});

test("a gateway fallback is neither a label nor a line of dialogue", async t => {
  const run = () => ({ neutralFallback: true, outputText: "bug" });
  const editor = mount(t, classifier, { run });
  await editor.nodes.suggest.onclick();
  assert.ok(editor.tags.every(tag => !tag.checked));
  assert.match(editor.nodes.status.textContent, /by hand/);
  const ferry = mount(t, game, { taskId: "my-ferry-task", run });
  await ferry.nodes.first.onclick();
  assert.match(ferry.nodes.line.textContent, /mitten/);
  assert.equal(ferry.nodes.state.textContent, "Midriver · 0 coins");
});

test("the ferry uses the right written lines offline, on 429/503 and on malformed dialogue", async t => {
  for (const answer of [undefined, new TypeError("offline"), { status: 429 }, { status: 503 },
    { code: "connection_required" }, { code: "access_denied" }, "", "x".repeat(121),
    '{"coins":100}', "<b>New ending</b>", "First line\nSecond line"]) {
    const { nodes, calls, advance } = mount(t, game, {
      taskId: "my-ferry-task", missingSDK: answer === undefined,
      run: () => {
        if (typeof answer !== "string") return Promise.reject(answer);
        return { outputText: answer };
      },
    });
    await nodes.second.onclick();
    assert.match(nodes.line.textContent, /verse twice/);
    assert.equal(nodes.state.textContent, "Midriver · 1 coin");
    assert.equal(nodes.first.disabled, false);
    advance(600);
    await nodes.first.onclick();
    assert.match(nodes.line.textContent, /brother/);
    assert.equal(nodes.state.textContent, "Far bank · 1 coin");
    assert.equal(calls.length, answer === undefined ? 0 : 2);
  }
});

test("a fast second click and overlapping turns never cause a second run", async t => {
  const response = pendingReply();
  const { nodes, calls, connections, advance } = mount(t, game, { taskId: "my-ferry-task", run: () => response.promise });
  const pending = nodes.first.onclick();
  assert.ok(nodes.first.disabled && nodes.second.disabled);
  advance(1000);
  await nodes.second.onclick();
  assert.equal(calls.length, 1);
  assert.deepEqual(connections, ["my-ferry-task"]);
  response.resolve({ outputText: "  The river’s quiet tonight.  " });
  await pending;
  assert.equal(nodes.line.textContent, "The river’s quiet tonight.");
  assert.equal(nodes.state.textContent, "Midriver · 0 coins");

  const fast = mount(t, game, { taskId: "my-ferry-task", run: () => ({ outputText: "Thank you." }) });
  await fast.nodes.second.onclick();
  fast.advance(100);
  await fast.nodes.first.onclick();
  assert.equal(fast.calls.length, 1);
  assert.equal(fast.nodes.state.textContent, "Midriver · 1 coin");
});

function* files(directory) {
  for (const file of readdirSync(directory, { withFileTypes: true })) {
    if (file.name === ".git" || file.name === "node_modules") continue;
    const path = join(directory, file.name);
    if (file.isDirectory()) yield* files(path);
    else if (file.isFile()) yield path;
  }
}

test("repository contains no credential literals, stale setup commands or private byline", () => {
  const forbidden = {
    "private byline": /\byu[l]i\s+d[a]i\b/i,
    "outdated setup": /\bnpm\s+create\s+4o2\b/i,
    "outdated CLI invocation": /\bnpx\s+(?:create-4o2\b|--yes\s+create-4o2(?!@latest\b))/,
    "unconfirmed install": /\bnpx\s+skills\s+add\b/,
    "private key": /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/,
    "token prefix": /\b(?:4o2_(?:run|owner)_|sk-|gh[pousr]_|github_pat_|npm_|AIza)[\w.-]{16,}/,
    "credential literal": /\b(?:\w+_)?(?:owner_?token|run_?key|api_?key|access_?token)["']?\s*[:=]\s*(?:["'`][\w.\/-]{16,}|[\w\/-]{24,})/i,
    "bearer literal": /\bBearer\s+[\w.\/-]{20,}/i,
  };
  for (const file of files(root)) {
    const content = readFileSync(file, "utf8");
    for (const [kind, pattern] of Object.entries(forbidden)) {
      // Report the file without echoing a possible credential into CI logs.
      assert.ok(!pattern.test(content), `${kind} in ${file}`);
    }
  }
});

test("classifier and ferry distinguish accepted results from written or manual fallbacks", async t => {
  for (const [response, label] of [
    [{}, "shared-pool"], [{ source: "local-ollama" }, "local-ollama"],
    [{ source: "fallback" }, "fallback"], [{ neutralFallback: true }, "fallback"],
    [{ status: 413 }, "fallback · 413"], [{ status: 429 }, "fallback · 429"],
  ]) {
    const run = () => {
      if (response.status) throw response;
      return { outputText: "bug", ...response };
    };
    const editor = mount(t, classifier, { taskId: "feedback", url: pages, run });
    const ferry = mount(t, game, { taskId: "ferry", url: itch, run });
    const original = editor.nodes.note.value;
    await editor.nodes.suggest.onclick();
    await ferry.nodes.first.onclick();
    const fallback = label.startsWith("fallback");
    assert.ok(editor.nodes.status.textContent.startsWith(label));
    assert.equal(editor.nodes.note.value, original);
    assert.equal(editor.tags[0].checked, !fallback);
    assert.ok(ferry.nodes.source.textContent.startsWith(label));
    assert.match(ferry.nodes.line.textContent, fallback ? /mitten/ : /^bug$/);
    assert.equal(ferry.nodes.state.textContent, "Midriver · 0 coins");
    assert.equal(editor.calls.length, 1);
    assert.equal(ferry.calls.length, 1);
  }
});

test("the three entry points separate draft, hosted task, retention and local-only contracts", () => {
  for (const path of ["SKILL.md", "skills/4o2-connect/SKILL.md", "README.md"]) {
    const text = read(path);
    for (const pattern of [
      /O4O2\.ask\(/, /1,024 characters.*4,096/, /32,768 UTF-8 bytes.*8,192 UTF-8 bytes/,
      /OH\/1.*1–1,?024 messages.*2,016,384.*2,000,000/,
      /72-hour TTL.*unclaimed empty shells.*preserves configured tasks/i,
      /13[ -]day/i, /48 hours/, /re-pair/i,
      /localPolicy: ['"]local-only['"]/,
    ]) assert.match(text, pattern, path + " missing " + pattern);
    assert.doesNotMatch(text, /\bpermanent\b|pair once|, not |—not /i);
  }
});

test("blackout-check inventories signed drafts and preserves run and stream detection", t => {
  const dir = mkdtempSync(join(root, ".blackout-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const file = join(dir, "index.html");
  function check(source) {
    writeFileSync(file, source);
    const result = spawnSync(process.execPath, [join(root, "packages/4o2-cli/bin/4o2.mjs"),
      "blackout-check", "--dir", dir, "--json"], { encoding: "utf8", cwd: dir });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }
  const draft = check('<script src="https://4o2.org/v1/4o2.js"></script><script>O4O2.ask(task, input)</script>');
  assert.equal(draft.calls, 1);
  assert.equal(draft.ready, false);
  assert.deepEqual(draft.unprotected, ["index.html"]);
  const guarded = check(read("examples/00-five-line-quickstart.html"));
  assert.equal(guarded.calls, 2);
  assert.equal(guarded.hasFallback, true);
  assert.ok(guarded.warnings.some(warning => warning.includes("loads a script")));
  const mixed = check("window.O4O2.ask(task, input, { fallback }); other.ask(); ai.run(input); ai.stream(input)");
  assert.equal(mixed.calls, 3);
  assert.equal(mixed.hasFallback, false);
});

test("the sketch connects with the public IDs for each setup path and labels the drawing", async () => {
  const script = read("examples/openprocessing-tide-origami/sketch.js");
  const taskId = crypto.randomUUID();
  const art = { palette: "moss", foldSymmetry: 4, waveCadence: 1, strokeWeight: 1, driftSpeed: 1, title: "A Quiet Paper Tide" };
  for (const [appId, result, label] of [
    ["", { outputJson: art }, /A Quiet Paper Tide.*shared-pool/],
    ["app", { outputJson: art, source: "local" }, /A Quiet Paper Tide.*local/],
    ["app", { outputJson: art, neutralFallback: true }, /Tide Beneath Paper Wings.*fallback/],
    ["app", { status: 413 }, /fallback.*413/],
    ["app", { status: 429 }, /fallback.*429/],
  ]) {
    let config, description;
    const O4O2 = { connect(options) {
      config = options;
      return { run() { if (result.status) throw result; return result; } };
    } };
    const canvasStub = { elt: { setAttribute(_, text) { description = text; } } };
    await runInNewContext(script.replace("YOUR_TASK_ID", taskId).replace('const APP_ID = "";', 'const APP_ID = "' + appId + '";') +
      "\ncanvas = canvasStub; choose(0);", { O4O2, document: {}, navigator: {}, AbortSignal, canvasStub });
    assert.deepEqual(structuredClone(config), appId ? { appId, taskId } : taskId);
    assert.match(description, label);
  }
});
