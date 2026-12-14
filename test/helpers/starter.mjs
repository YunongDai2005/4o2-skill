import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// Run the actual inline script. Only the DOM, the clock and the SDK are fakes.
export function mount(t, folder, { url = "http://localhost:8000/", taskId = "", run, missingSDK = false, fetch, delegate, clipboard } = {}) {
  const html = readFileSync(new URL("../../" + folder + "/index.html", import.meta.url), "utf8");
  const nodes = {};
  function element(tag) {
    return {
      tag, replaceChildren(...children) { this.children = children; },
      hidden: /\bhidden\b/.test(tag), disabled: false, textContent: "",
      setAttribute(name, value) { this[name] = value; },
      focus() { this.focused = true; },
    };
  }
  for (const [, tag, id, text] of html.matchAll(/<([^>]*\bid="([^"]+)"[^>]*)>([^<]*)/g)) {
    nodes[id] = element(tag);
    nodes[id].textContent = text;
  }
  if (nodes.note) {
    nodes.note.value = html.match(/<textarea[^>]*>([^<]*)<\/textarea>/)[1];
    nodes.note.maxLength = Number(html.match(/maxlength="(\d+)"/)[1]);
  }
  const tags = [...html.matchAll(/<input [^>]*name="tag" value="([^"]+)"/g)]
    .map(([, value]) => ({ value, checked: false }));
  const calls = [], connections = [], scripts = [], popups = [];
  const sdk = {
    delegate,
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
    location: new URL(url), navigator: { clipboard }, fetch, AbortSignal, performance: { now: () => now },
    alert: popup, confirm: popup, prompt: popup, open: popup,
    document: {
      getElementById: id => nodes[id],
      querySelectorAll: selector => selector === 'input[name="tag"]' ? tags : [],
      createElement: element,
      head: {
        append(script) {
          scripts.push(script.src);
          if (fetch) return fetch(script.src).then(script.onload, script.onerror);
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
