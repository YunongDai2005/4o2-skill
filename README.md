# 4O2 · Live AI for static HTML, GitHub Pages and indie games

Sort a bug report on GitHub Pages or let a player bargain with a ferry keeper. [4O2](https://4o2.org/) runs shared AI without asking visitors for API keys. Start in a browser module with two lines and no registration.

```js
import O4O2 from "https://4o2.org/v1/4o2.mjs"
const { outputText, source } = await O4O2.ask("Reply as a ferryman.", "Can I sing?")
```

- **Web and games.** Use the browser SDK for static HTML, GitHub Pages, itch.io HTML5, Godot Web and Unity WebGL. Keep a Roblox Run Key on the game server.
- **Native and desktop.** [Six single-file clients](https://4o2.org/register?platform=public-http) cover Godot, Unity, Python, Swift, Rust and JavaScript without Node.js. Choose public HTTP only when anyone with the task ID may use the quota.
- **Local and offline.** Run a compatible task on the device or a paired `4o2-drive.v1` companion. Bundle written dialogue and manual controls so the app still works offline. The [escape hatch](escape-hatch/) includes a blackout drill and self-hosted routes.
- **Shared tables.** [Living Artifacts](https://4o2.org/living) compares two schedules or rulesets locally. Publish a version for others to fork and sync.

| Start with one HTML file | What happens when the pool is busy |
| --- | --- |
| [Classify text on GitHub Pages without exposing an API key](examples/github-pages-text-classifier/) | The feedback note stays in the editor. Choose `bug`, `feature` or `question` by hand. |
| [Add AI NPC dialogue to an itch.io HTML5 game without player API keys](examples/itchio-html5-npc-dialogue/) | The ferry keeper uses a written line. The game still follows the player's choices. |
| [Reconcile field takes across devices](examples/local-first-delegation/) | Levels, quick tags and original notes remain in the session log. Clipped takes stay unverified. |

[4O2](https://4o2.org/) runs a [shared public pool](#what-the-pool-covers) for user-initiated tasks. Light tasks run on a click without a login popup. A coding agent can set up the project without a human account or an existing key.

**If `4o2.org` goes offline**, the starters still work with manual tags, written dialogue and local take logging. [Run the blackout drill or self-host the classifier and dialogue tasks](escape-hatch/) on Node 20+ or a Cloudflare Worker.

## Try a starter

Open [Summarize a note](examples/00-five-line-quickstart.html) on localhost or a hosted page. A blank ID uses `O4O2.ask()` for a signed draft without registration. A browser quickstart ID uses `O4O2.connect(taskId).run(input)`. The preview takes the first sentence on the device.

Drafts allow 1,024 characters for `task` and 4,096 for `input`. Count Unicode code points. The current gateway code limits the signed `POST /v1/instant` to 32,768 UTF-8 bytes, including the proof and encoded payload. Older deployments can enforce 8,192 UTF-8 bytes, so multibyte text can hit the byte limit first. On `413`, offer to shorten the note. On `429`, keep it and respect any retry hint. Display the result’s `source` so readers can tell `shared-pool`, `local` (including engine names like `local-ollama`) and `fallback` apart.

Open a starter's `index.html` directly for offline use. To serve the pages locally, run this from the repository root and open the [feedback editor](http://127.0.0.1:8000/examples/github-pages-text-classifier/), [the ferry](http://127.0.0.1:8000/examples/itchio-html5-npc-dialogue/) or [the field session](http://127.0.0.1:8000/examples/local-first-delegation/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

On localhost, the feedback editor and field session can set up a development task on first model use. **The bundled ferry stays offline everywhere when `TASK_ID` is empty.** Pay or sing, land on the far bank, then choose **Copy AI Remix Prompt** to adapt the story. **For a fork**, run the command in the [classifier](examples/github-pages-text-classifier/README.md), [game](examples/itchio-html5-npc-dialogue/README.md) or [field session](examples/local-first-delegation/README.md) guide once in your own project. Put only the returned public `taskId` in `index.html`. Reusing a creator's ID also reuses their allocation.

In the [latest itch.io edition of The last ferry](https://yunongdai2005.itch.io/npc-dialogue-bridge), tell Nell why you’re late in up to 140 characters. Switch to written dialogue at any time, or download a clean HTML starter with a blank task ID. Choose offline mode before answering to keep your reason on the device.

In the Field Session & Take Reconciler, compare two phones at 5× different gain. Both read 4.0× their own noise floor with **0 calls**. Use **Outbound Policy** to keep the log local, preview a redacted summary or approve a full note. Only **Suggest edit** delegates a revision through `O4O2.delegate`.

## Set up a project with a coding agent

Install the [4o2-connect skill](skills/4o2-connect/SKILL.md) with the first command. The second shows how the agent can provision a browser task on its own.

```sh
npx --yes skills add YunongDai2005/4o2-skill
npx --yes create-4o2@latest --where browser --name note-summary --task "Summarize one note in one sentence." --json
```

The agent can also send one `POST https://4o2.org/v1/dev/quickstart` from a trusted machine. Keep the owner token and any server Run Key private. [HTTP setup and task edits](https://4o2.org/docs/setup.md)

New tasks default to `open-horizon` (OH/1). Chat accepts 1–1,024 messages within a 2,016,384-byte request. The default input budget is 2 MB (2,000,000 bytes). Individual tasks can set lower limits. All keys and player seats draw on the same app budget.

Keep the task instructions with your project. The default 72-hour TTL applies to unclaimed empty shells. The current cleanup code preserves configured tasks. Older deployments can remove an unclaimed app with a task if it has no grants or receipts. Verify the task before shipping.

For a browser quickstart task, load `https://4o2.org/v1/4o2.js` and use the public ID. For web projects created through `/register`, use both public IDs with `O4O2.connect({ appId, taskId })`. This avoids `403 slot_denied` in older one-ID examples.

```js
const ai = O4O2.connect("your-task-id");
button.onclick = async () => {
  try {
    const result = await ai.run(note.value);
    const source = result.neutralFallback ? "fallback" : result.source ?? "shared-pool";
    summary.textContent = source + " · " + result.outputText;
  } catch (error) {
    summary.textContent = error.status === 413 ? "413 · Shorten the note." :
      error.status === 429 ? "429 · Pool busy. Try later." : "Your note is still here.";
  }
};
```

Tasks created without a project URL can run from any origin, including `file://`, with limited supply. Adding a public project URL opens more of the pool and enables cross-device saves. Offer Passkey verification when a person chooses to save across devices or requests a heavier task that requires it.

## Decide when and where to run a model

Use [`O4O2.delegate` for a single decision](examples/local-first-delegation/). Create the flow once and call `step` on a user action. For example, given a feedback task with three labels and its public `taskId`, keep manual choices local and send only an approved excerpt.

```js
const ai = O4O2.connect(taskId, { localPolicy: "auto" })
const flow = O4O2.delegate({
  client: ai,
  evaluate: note => note.tag ? { status: "resolved", value: note.tag }
    : !note.text.trim() ? { status: "insufficient", missing: "text" }
    : { status: "delegate", evidence: note.approvedExcerpt, fallback: null },
  outbound: excerpt => excerpt?.trim() || null,
  verify: reply => ["bug", "feature", "question"].includes(reply.outputLabel)
    ? { ok: true, value: reply.outputLabel } : false
})
const decision = await flow.step({ text: "Export fails.", approvedExcerpt: "Export fails." })
```

Ignore `superseded` decisions and keep the draft on failure. `outbound: "none"` blocks delegation. `outbound` controls the evidence sent to the client. Choose the client's `localPolicy` separately.

**When input must never fall back to the cloud**, set `localPolicy: 'local-only'` and handle failure on the device. The default `auto` can send input to the cloud. For offline use, bundle the SDK and instructions, configure a trusted local engine and use `O4O2.ask(task, input, { localPolicy: 'local-only' })`.

For [local models and paired devices](skills/4o2-connect/SKILL.md#local-models-and-paired-devices) with a registered ID, the owner must first opt a compatible `t1-lite` task into **public** instructions and output rules with `localBrowserAi: true`. The SDK reads `/v1/tasks/:taskId/local-spec?v=2`. A quickstart or `plan --local-only` alone does not enable local inference.

- Start an installed Ollama model and call `O4O2.configureLocal({ kind: "ollama", model: "qwen2.5:7b", localPolicy: "local-only" })` before connecting. For a trusted OpenAI-compatible local server, use `kind: "openai-compat"` with the installed model ID and `baseUrl: "http://127.0.0.1:8080"`.
- Alternatively, pair a trusted `4o2-drive.v1` companion using `O4O2.pairDevice(codeFromUser)`. Keep the code private. Show `O4O2.listPairedDevices()` and let the user forget a device with `O4O2.unpairDevice(deviceId)`. Use an external model that supports Chinese for `zh`. The Chrome adapter skips `zh` tasks and Han-only input.
- Drive’s pinned WebTransport leaf certificate lasts about 13 days. Rotation can start with under 48 hours remaining or earlier after address changes. Re-pair pinned clients with a fresh trusted code after rotation.
- Use `O4O2.connect(taskId, { localPolicy: "local-only" })` for a single-turn text `run()` without cloud inference. The SDK, public specification and engine can still require network access. Check `result.source` and keep a bundled fallback. `cloud-only` bypasses local execution. For built-in adapters, **`stream()` is cloud-only** and rejects with `local_unavailable` under `local-only`.

## Pick your platform

| Platform | What the complete recipe includes |
| --- | --- |
| Server, Roblox, Minecraft, bot, Shortcuts, n8n or hardware | Run `npx --yes create-4o2@latest --where server --task "..."` on a trusted machine to create a task and a scoped Run Key. Keep the key on the server. Call `POST https://4o2.org/v1/run` or use an OpenAI SDK with `https://4o2.org/v1` and `model: "<taskId>"`. |
| Static web / React / Vite | Single-ID silent connection (`O4O2.connect("your-task-id")`), hover prewarm, 24h DPoP silent device grants, optional `ai.keep()` passkey cross-device saves, optional `AI supported by 4O2` credit, and `preferLocal`. |
| HTML5 games / Godot Web / Unity WebGL | A single-file NPC game and browser bridges for player-initiated dialogue. Start with one task ID. Add your itch.io project URL when you need Passkey or broader pool access. |
| Chrome extension / Manifest V3 | Packaged SDK, extension CSP, and direct in-panel `chrome-extension://<id>` passkey sign-in (`launchWebAuthFlow` fallback). |
| iOS / macOS SwiftUI | `ASWebAuthenticationSession`, CryptoKit P-256, PKCE S256, a device-bound token and a signed request. |
| Tauri / Electron / bounded CLI | System browser, ephemeral loopback listener, callback state, timeout and cleanup. |

[Four complete integration recipes](https://4o2.org/llms-full.txt) · [Focused machine-readable index](https://4o2.org/llms.txt) · [Markdown copy](https://4o2.org/llms.md)

## What the pool covers

**Device-local first.** Use `preferLocal` or an enabled browser model when the device can do the work. Local results use no pool capacity. **4O2 includes a built-in shared tier for interactive tasks** and never trades user data for compute.

Use one bounded call per click, game turn or installation event. Keep a local fallback. Capacity varies, and the pool excludes unattended bulk processing and autonomous coding loops. [Live capacity](https://4o2.org/pool) · [Play live works](https://4o2.org/explore)

- **About.** 4O2 is lightweight infrastructure for sharing small AI tools and games. Reach the team at [contact@4o2.org](mailto:contact@4o2.org).
- **Shared tier.** 4O2 charges no fees or revenue share. Tips, ordinary ads and one-time paid games and tools are welcome. Keep 4O2 capacity out of per-call charges, paid AI subscription tiers and API resale.
- **Privacy.** Registration stores task instructions. Use a signed draft to keep the instructions in your app without creating a hosted task. For remote runs, the model provider receives the input and applies its own retention policy. Users can opt into cross-device saves or share a nickname or locale. [Privacy](https://4o2.org/privacy)
- **Self-hosting.** The [MIT-licensed `escape-hatch/`](escape-hatch/) serves `/v1/run` and `/v1/chat/completions` with your task IDs and provider. Switch the server URL and credentials, or proxy browser calls through your backend. [CLI `eject`](packages/4o2-cli/README.md#leave-anytime-eject--self-hosting) includes a minimal browser client for buffered text, labels and basic JSON. Streaming, delegation, local runtimes, pairing and hosted saves need separate replacements. The [blackout drill](test/escape-hatch.test.mjs) blocks the domain and all subdomains, then checks the classifier, ferry and both servers.
- **Limits.** URL-free tasks use the limited no-per-call-cost pool. By default it is exempt from app-level minute and day thresholds, with up to 32 concurrent runs per device grant and separate upstream limits. New apps on enforced routes start at 60 requests per rolling minute and 250,000 usage units per UTC day. On `429`, use a local fallback or wait for `Retry-After` when supplied. [Gateway limits](https://4o2.org/docs/ai-guide.md#bursts-and-capacity)

[Skill instructions](skills/4o2-connect/SKILL.md) · [API guide](https://4o2.org/docs/ai-guide.md) · [Button guidelines](https://4o2.org/docs/connect.md) · [Button adaptation roadmap](skills/4o2-connect/references/button-adaptation-roadmap.md)

## Runnable examples

| File | Exercise |
| --- | --- |
| [Summary quickstart](examples/00-five-line-quickstart.html) | Try a signed draft, a registered task or an on-device preview. |
| [Tide × Origami](examples/openprocessing-tide-origami/) | Paste a p5.js sketch into OpenProcessing. Preset choices drive a drawing with a local fallback. |
| [Local hook](examples/01-single-html-local-hook.html) | Count words on the device using `preferLocal`. |
| [Manual PKCE and DPoP](examples/02-passkey-pkce-dpop.html) | Register the exact callback URL displayed in the page. Inspect one redirect, signed inference and numeric feedback submission. This low-level example keeps the grant in memory for one page visit. |
| [Node API and MCP](examples/03-node-api-and-mcp.mjs) | Run `node examples/03-node-api-and-mcp.mjs` with Node 22+. A private `O4O2_OWNER_TOKEN` enables the optional owner-only MCP call. |
| [HTML5 interrogation game](examples/05-web-game-interrogation.html) | Play up to four turns with a local mock or a hosted NPC. Use the [task schema](examples/game-engines/README.md#interrogation-task) when publishing. |
| [Godot 4 Web and Unity WebGL](examples/game-engines/README.md) | Copy a browser bridge and follow the itch.io setup steps, or play the [live itch.io demo](https://yunongdai2005.itch.io/npc-dialogue-bridge). |
| [The last ferry template](https://github.com/YunongDai2005/itchio-html5-npc-dialogue) | Remix a single-file itch.io game. Verify both routes offline with `node test.mjs` in the template. |
| [GitHub Pages text classifier template](https://github.com/YunongDai2005/github-pages-text-classifier) | Click **Use this template** or try the [live feedback classifier](https://yunongdai2005.github.io/github-pages-text-classifier/). |
| [Single-file GitHub Pages template](https://github.com/YunongDai2005/single-file-ai-html) | Click **Use this template** to publish one `index.html` AI tool on GitHub Pages with no backend. |

Run `node --test` with Node 20+ to check the starters and self-hosted routes offline. The tests need no packages or keys. For a coordinated release with a neighboring `../4o2` checkout, run `node scripts/check-mirrors.mjs` after syncing. It requires byte-for-byte agreement on the published skill and the entire CLI package.

[MIT license](LICENSE)
