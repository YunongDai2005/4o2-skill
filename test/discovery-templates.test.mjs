import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";

const root = resolve(import.meta.dirname, "..");
const read = path => readFileSync(join(root, path), "utf8");
const classifier = "examples/github-pages-text-classifier";
const game = "examples/itchio-html5-npc-dialogue";
const itch = "https://html-classic.itch.zone/html/123/index.html";
const pages = "https://another-creator.github.io/feedback/";
const setup = "npx --yes create-4o2@latest quickstart --web --name";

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

test("Context7 points to the skill and examples and identifies the correct service", () => {
  const config = JSON.parse(read("context7.json"));
  assert.equal(config.$schema, "https://context7.com/schema/context7.json");
  assert.match(config.projectTitle, /4o2\.org/i);
  assert.ok(config.projectTitle.length <= 100);
  assert.match(config.description, /4o2\.org/i);
  assert.match(config.description, /4o2\.dev/i);
  assert.match(config.description, /x402/i);
  assert.ok(config.description.length <= 500);
  assert.deepEqual(config.folders.toSorted(), ["examples", "skills/4o2-connect"]);
  for (const folder of config.folders) assert.ok(statSync(join(root, folder)).isDirectory());
  // Context7 includes the root README automatically, even with a folder list.
  assert.match(config.rules.join(" "), /README\.md/);
  for (const rule of config.rules) assert.ok(rule.length > 0 && rule.length <= 255);
  for (const file of ["README.md", "skills/4o2-connect/SKILL.md"]) {
    for (const path of [classifier, game]) assert.ok(read(file).includes(path));
  }
});

// Run the actual inline script. Only the DOM, the clock and the SDK are fakes.
function mount(t, folder, { url = "http://localhost:8000/", taskId = "", run, missingSDK = false } = {}) {
  const html = read(folder + "/index.html");
  const nodes = {};
  for (const [, tag, id] of html.matchAll(/<([^>]*\bid="([^"]+)"[^>]*)>/g)) {
    nodes[id] = {
      hidden: /\bhidden\b/.test(tag), disabled: false, textContent: "",
      setAttribute(name, value) { this[name] = value; },
      focus() { this.focused = true; },
    };
  }
  if (nodes.note) {
    nodes.note.value = html.match(/<textarea[^>]*>([^<]*)<\/textarea>/)[1];
    nodes.note.maxLength = Number(html.match(/maxlength="(\d+)"/)[1]);
  }
  const tags = [...html.matchAll(/<input [^>]*name="tag" value="([^"]+)"/g)]
    .map(([, value]) => ({ value, checked: false }));
  const calls = [], connections = [], scripts = [], popups = [];
  const sdk = {
    connect(config) {
      connections.push(config);
      return {
        run(input, options) {
          calls.push({ input, options });
          return run(input, options);
        },
      };
    },
  };
  let now = 0;
  const popup = () => popups.push(true);
  const browser = {
    location: new URL(url), AbortSignal, performance: { now: () => now },
    alert: popup, confirm: popup, prompt: popup, open: popup,
    document: {
      getElementById: id => nodes[id],
      querySelectorAll: selector => selector === 'input[name="tag"]' ? tags : [],
      createElement: tag => ({ tag }),
      head: {
        append(script) {
          scripts.push(script.src);
          if (missingSDK) return script.onerror(new Error("offline"));
          browser.O4O2 = sdk;
          script.onload();
        },
      },
    },
  };
  browser.window = browser;
  const scriptsInPage = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.equal(scriptsInPage.length, 1);
  assert.doesNotMatch(scriptsInPage[0][1], /src=/);
  const source = scriptsInPage[0][2];
  assert.ok(source.includes('const TASK_ID = "";'), "Ship without a reusable task ID");
  runInNewContext(source.replace('const TASK_ID = "";', `const TASK_ID = ${JSON.stringify(taskId)};`),
    browser, { filename: folder + "/index.html" });
  assert.deepEqual([scripts, connections, calls], [[], [], []], "Opening the page must be idle");
  t.after(() => {
    assert.deepEqual(popups, []);
    for (const src of scripts) assert.equal(src, "https://4o2.org/v1/4o2.js");
    for (const { options } of calls) {
      assert.equal(options.autoAuthorize, false);
      assert.ok(options.signal instanceof AbortSignal);
      assert.ok(options.maxTokens > 0 && options.maxTokens <= 512);
    }
  });
  return { nodes, tags, calls, connections, scripts, advance: ms => { now += ms; } };
}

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

test("blank notes cost nothing and late replies cannot replace edits or a manual choice", async t => {
  const response = Promise.withResolvers();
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
  assert.equal(nodes.setup.hidden, true);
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
  const ferry = mount(t, game, { run });
  await ferry.nodes.first.onclick();
  assert.match(ferry.nodes.line.textContent, /mitten/);
  assert.equal(ferry.nodes.state.textContent, "Midriver · 0 coins");
});

test("the ferry uses the right written lines offline, on 429/503 and on malformed dialogue", async t => {
  for (const answer of [undefined, new TypeError("offline"), { status: 429 }, { status: 503 },
    { code: "connection_required" }, { code: "access_denied" }, "", "x".repeat(121),
    '{"coins":100}', "<b>New ending</b>", "First line\nSecond line"]) {
    const { nodes, calls, advance } = mount(t, game, {
      missingSDK: answer === undefined,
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
  const response = Promise.withResolvers();
  const { nodes, calls, connections, advance } = mount(t, game, { run: () => response.promise });
  const pending = nodes.first.onclick();
  assert.ok(nodes.first.disabled && nodes.second.disabled);
  advance(1000);
  await nodes.second.onclick();
  assert.equal(calls.length, 1);
  assert.match(connections[0].task, /Nell/);
  response.resolve({ outputText: "  The river’s quiet tonight.  " });
  await pending;
  assert.equal(nodes.line.textContent, "The river’s quiet tonight.");
  assert.equal(nodes.state.textContent, "Midriver · 0 coins");

  const fast = mount(t, game, { run: () => ({ outputText: "Thank you." }) });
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
