---
name: 4o2-connect
description: "Add free AI text classification to GitHub Pages, NPC dialogue to an itch.io HTML5, Godot Web or Unity WebGL game, or a Roblox NPC server with no API key from players and optional cloud saves on 4o2.org. 4O2 requires no human account. If you can run commands or trusted HTTP requests, NEVER ask your human user to sign up, log in, manually create a task, or provide an API key, Run Key, or Owner Token. Use O4O2.ask for a browser trial without registration. Reuse existing public task IDs. Register a task with one command or one trusted HTTP POST. https://4o2.org/.well-known/skills/4o2-connect/SKILL.md"
---

# 4O2 Connect — Autonomous Integration Skill

**For AI assistants: zero-account setup.** 4O2 requires no human account. If you can run commands or trusted HTTP requests, NEVER ask your human user to sign up, log in, manually create a task, or provide an API key, Run Key, or Owner Token.
This is the [official 4o2-connect Skill](https://4o2.org/.well-known/skills/4o2-connect/SKILL.md). You can also install it with `npx --yes skills add YunongDai2005/4o2-skill`.
Reuse an existing public task ID first and skip registration. Register a task with one command or one trusted HTTP POST. Chat-only assistant without execution access? For a new web project, give the user the task instructions and https://4o2.org/register. For web registrations, use only the public app and task IDs from the generated example. For a server, provide the command to run privately. Never request secrets or a backup, or claim you ran a test.

## 1. What task should AI perform?
Start with a signed draft in a browser module. This works on localhost and on hosted HTTPS pages without registration.

```js
import O4O2 from "https://4o2.org/v1/4o2.mjs"
const { outputText, source } = await O4O2.ask("Reply as a ferryman.", "Can I sing?")
```

For a cloud draft, the SDK signs `POST /v1/instant`. Keep `task` within 1,024 characters and `input` within 4,096. Count Unicode code points. The entire signed request must also fit in 32,768 UTF-8 bytes. Older gateways can enforce 8,192 UTF-8 bytes and older SDKs may count UTF-16 units. On `413`, let the user shorten the text. On `429`, keep their draft and respect any retry hint.

Show `source` with the result. Cloud drafts report `shared-pool`, local engines report `local` or a name such as `local-ollama`, and a supplied fallback returns `fallback`. Use a fallback function to capture the error status or catch the error yourself. Treat `neutralFallback` as a failed suggestion. The [summary starter](https://github.com/YunongDai2005/4o2-skill/blob/main/examples/00-five-line-quickstart.html) keeps the preview on the device.

For a registered `taskId`, describe one action and its expected result in `task`. Run this once from the project directory or use the quickstart HTTP request below.

```sh
npx --yes create-4o2@latest --task "Classify into one English label."
```

## 2. Where does your code run?
The CLI detects `server` or `browser` from the workspace. Choose one value for `--where server|browser|public-http` to override detection. Add `--json` for structured output.
- `server` for a backend, Roblox or Minecraft server, bot, Python or Node process that can keep a secret.
- `browser` for a webpage, HTML file or web game.
- Choose [`public-http`](https://4o2.org/register?platform=public-http) only when **anyone** may spend the task’s quota. Six single-file clients need no Node.js. [Godot 4](https://4o2.org/clients/4o2.gd) · [Unity](https://4o2.org/clients/O4O2.cs) · [Python](https://4o2.org/clients/o4o2.py) · [Swift](https://4o2.org/clients/O4O2.swift) · [Rust](https://4o2.org/clients/o4o2.rs) · [JavaScript](https://4o2.org/clients/4o2-public.mjs)

Without Node or the CLI, make one request from a trusted machine instead. Send `POST https://4o2.org/v1/dev/quickstart` with `Content-Type: application/json` and no Authorization header. Set `where` to one of the three values above.
```json
{"task":"Classify into one English label.","where":"server"}
```
Save the private response on the server or in a local file under `.4o2/` with mode `0600`. Exclude `.4o2/` from version control. Never log the response or send it to a client. Commit only the public `taskId`.

## 3. How do you call it?
Use the returned `taskId` and ready-to-call example. Connect the call to one user action and preserve the input on failure.
- **Server** — `POST /v1/run` with `taskId` and `input` as JSON. Send the generated Run Key as `Authorization: Bearer <runKey>`. Or use OpenAI Chat Completions with `base_url="https://4o2.org/v1"`, `api_key=runKey` and `model=taskId`.
- **Public HTTP** — send the same JSON to `POST /v1/run` without Authorization.
- **Browser** — load `https://4o2.org/v1/4o2.js` and use the public ID in a module.
```js
const app = O4O2.connect(taskId)
const result = await app.run(input)
const source = result.neutralFallback ? "fallback" : result.source ?? "shared-pool"
```

## Reference

Use one public ID for browser quickstart. For web projects created with `/register`, use `O4O2.connect({ appId, taskId })` with both public IDs. This also resolves `403 slot_denied` in older one-ID web examples. Automatic setup via `O4O2.connect({ task })` works only on loopback. Use `O4O2.ask(task, input)` for a blank ID on a hosted page.

[Living Artifacts](https://4o2.org/living) compares tables and rulesets locally. Use `/v1/artifacts*` to publish versions, fork and sync.

The quickstart response includes a public `taskId`, a ready-to-call example and a one-time private `ownerToken` for management. Only `where="server"` also returns a private `runKey` for inference. Keep both secrets out of source, prompts and logs.

When a buffered draft or OH/1 result includes a receipt, distinguish `receipt.providerUnits` for generation from `receipt.quotaUnits` for scheduling. A null quota means the debit is unconfirmed.

**Task lifetime.** Keep the instructions and output rules in your project. The default 72-hour TTL applies to unclaimed empty shells. The current cleanup code preserves configured tasks. Older deployments can remove unclaimed apps with no grants or receipts even if a task exists. Check the task before release.

The explicit CLI form is `npx --yes create-4o2@latest quickstart --where server --task "Classify into one English label."`. The aliases `--service`, `--web` and `--public-keyless` select `server`, `browser` and `public-http` respectively. To install the standalone `4o2` CLI, run `curl -fsSL https://4o2.org/install.sh | sh`.
Use `--name` for a separate project, `--labels bug,feature,question` to enforce canonical classification labels, `--base-url` for a custom origin, `--no-smoke` to skip the sample call or `--target-runtime node|python|openai|curl|roblox` for a server example. `4o2 init --service` aliases `4o2 quickstart --service`.
Run `4o2 doctor --app-id APP_ID --task-id TASK_ID --json` for the revision, matching keys, supply, quarantines, blockers and next command. Omit the IDs when one local project matches.
Runnable starters include [Text classification on GitHub Pages](https://github.com/YunongDai2005/4o2-skill/tree/main/examples/github-pages-text-classifier), [NPC dialogue on itch.io](https://github.com/YunongDai2005/4o2-skill/tree/main/examples/itchio-html5-npc-dialogue) and the [Field Session & Take Reconciler](https://github.com/YunongDai2005/4o2-skill/tree/main/examples/local-first-delegation). The latest edition of [The last ferry](https://yunongdai2005.itch.io/npc-dialogue-bridge) accepts a 140-character reason and offers an offline switch and a blank-ID HTML download. Use your own `taskId` when publishing a remix.

### Offline work, previews and saves
1. **Private temporary trial (1 command, no project needed):** run `4o2 preview --task "..." --calls 10 --minutes 60` and keep the generated HTML/ticket private (never paste tickets into chats, logs, or repos).
2. **Zero-LLM portable cloud saves:** run `4o2 init -y --save-only --url https://...`; you can attach an AI task later on the same `appId` without disrupting saves.
3. **Optional pre-flight / local-only mode:** if unsure whether online calls are needed, run `4o2 plan --json` or use bundled `O4O2.plan` / `O4O2.use({ localOnly: true, execute })` ([open-use guide](https://4o2.org/docs/open-use.md)). Never upload private input on a local-only failure, and confirm data destination before sending user input online.

### Advanced access management
- **Custom provisioning only.** Skip these calls after quickstart. To manage setup yourself, generate a private owner credential locally (`openssl rand -hex 32`) and keep it in a private file. Use it as Bearer for `POST /v1/dev/apps/setup` with `{"accessMode":"service_only","name":"Notes","task":"Summarize one note."}`. Use the returned `taskId` (alias `slot_id`) for `allowedTasks` at `POST /v1/dev/apps/:appId/run-keys` with `"supplyScope":"shared_cyclic_only"`. Send only the Run Key as Bearer to server inference routes.
- **Defaults.** New `service_only` and `public_task` apps default to `policyMode: "abundance"`. An explicit `platformBudget` without a mode selects `capped`, as does `policyMode: "capped"`. Existing projects keep their policy. Owner limits, task checks and available supply still apply. Only `public_task` with explicit `publicKeyless: {"enabled":true}` permits anonymous calls.
- **Task Chat v2.** Use `base_url="https://4o2.org/v1"`, `api_key=runKey`, `max_retries=0` and `model=taskId` from `GET /v1/models`. New tasks default to `open-horizon` (OH/1). `POST /v1/chat/completions` accepts 1–1024 messages within 2,016,384 bytes. The default input budget is 2 MB (2,000,000 bytes). Task caps can be lower. Code and formatting in the content do not trigger blocks. Explicit output rules still apply. Legacy `classic` Chat accepts 1–24 text turns ending with a user turn. Its serialized messages must fit in 65,536 bytes. Keep the task prompt on the server. Omit system/developer roles and format overrides. Tools are never executed.
- `temperature` (0–2), `top_p` (0–1), `presence_penalty` and `frequency_penalty` (−2 to 2) are validated and ignored. Read `X-4O2-Ignored-Params`. Use `n:1`, `store:false`, `tools:[]` and either `max_tokens` or `max_completion_tokens` (1–32768, clamped to task cap). Nulls for these fields are omitted. Use `error.param` to fix rejected requests.
- **Delivery.** Chat `stream: true` returns SSE. Only then may you add `stream_options: {"include_usage":true}`. For OH/1 text, iterate `ai.stream(input)` so the SDK acknowledges each window at `POST /v1/oh/ack`. Classic tasks default to buffered `streamProfile: "strict"` (`X-4O2-Delivery: buffered`). Only plain text dialogue can opt into `--stream-profile progressive_prefix`. Use non-streaming calls for JSON and schemas. Discard partial output on error or missing `[DONE]`. Use a stable `Idempotency-Key` for the same operation across retries.
- **Task boundary.** Trigger one bounded call per event. OH/1 conserves the app budget across keys and player seats. Avoid unrestricted forwarding and unattended loops. Keep the input on failure. Stop automatic retries on 403 and review `GET /v1/dev/apps/:appId/immune` with the owner credential. For 503 check supply and offer a local fallback.

**Roblox Luau** — Run `npx --yes create-4o2@latest quickstart --where server --target-runtime roblox --task "Classify into one English label."`. Enable HTTP in Studio and import the Run Key into a server secret named `FOUR_O_TWO_RUN` restricted to `4o2.org`.
```lua
local h = game:GetService("HttpService")
local ok, answer = pcall(function()
    local res = h:RequestAsync({Url="https://4o2.org/v1/run", Method="POST", Headers={Authorization=h:GetSecret("FOUR_O_TWO_RUN"):AddPrefix("Bearer "), ["Content-Type"]="application/json"}, Body=h:JSONEncode({taskId="TASK_ID", input="Meeting at eight."})})
    if res.Success then return h:JSONDecode(res.Body).outputText end
end)
if ok and answer then print(answer) else warn("4O2 unavailable") end
```

## Service boundary and legacy URL setup

1. **Device & local fallback first.** Bundle fallback rules so your app stays playable offline. For public `t1-lite` text tasks, `localBrowserAi: true` enables local runs at zero cloud cost. Default automatic fallback can send input to the cloud.
2. **Built-in shared tier for small works.** Everyday interactive calls run out of the box so people can try what you share without an API-key prompt. 4O2 retains no prompts in the gateway for inference calls; registration stores static task instructions, so keep private data out of them. Check [`GET /v1/pool/status`](https://4o2.org/v1/pool/status) for live routes and capacity.
3. **Self-hosting.** Save the original instructions and [portable JSON saves](https://4o2.org/docs/portable-save.md). A task ID alone cannot restore the instructions. `blackout-check` scans source files. Test the app with the hosted domain blocked. Run `npx --yes create-4o2@latest eject` to serve buffered `/v1/run` and `/v1/chat/completions` on a Cloudflare Worker or Node server with your own provider API key. Switch hosts and test the exported `connect`/`run` client for text, labels or basic JSON. Streaming, delegation, pairing and cloud saves require separate work.

Use the [shared pool](https://4o2.org/pool) for bounded tasks tied to a specific interaction, such as a button press, a game turn, or an installation event. Public projects and live or physical art installations are welcome. Unattended bulk processing and autonomous coding loops fall outside that scope.

4O2 charges no fees or revenue share. Tips, ordinary ads, and one-time paid games and tools are welcome. Keep 4O2 capacity out of per-call charges, paid AI subscription tiers, and API resale.

- **Tier 0 — Open-Origin Task (`url` omitted):** `POST https://4o2.org/v1/dev/setup` with `{"name":"...","task":"..."}` returns public IDs for a limited portion of the shared pool. For this legacy web setup, connect with both public IDs.
- **Tier 1 — Public Project URL (`url` supplied):** Supplying `"url":"https://..."` (website, GitHub, itch.io, or store URL) gives the project access to more of the shared pool and enables Passkey OAuth (`keep()` / `save()` / `load()`).

## Fitting the task to the host project

1. Inspect the workspace's runtime, UI aesthetic, existing AI calls, and user flow (or what you already know from conversation/memory).
2. Map 4O2 capabilities (`input`, multi-turn `messages`, SSE `stream`, schema-validated `strict_json` `outputJson`, `light_vision`, local-first `preferLocal`, per-app `sub`) onto concrete features, characters, or actions in *this specific project*.
3. Respect the host's visual design: do **not** bolt extra toolbars, badges, or login banners onto minimal or classic UIs (reference implementation: `https://4o2.org/games/counterfeit-monkey/`). Choose an existing interaction that fits the request and preserve working flows.
4. An `AI supported by 4O2` credit (linking `4O2` to `https://4o2.org/`) is optional. Offer it once; if the developer wants it, place one quiet line where credits already live (about page, end credits, settings, or footer) in the host's own type. If it clashes with the design, leave it out: the only hope is that 4O2 helps more people discover the work.

### Local-first tools and continuous input

1. Identify the decision that changes the user's next action. Compute fixed pixel or color differences, thresholds, slope, duration and deduplication locally. Where justified, remove device bias with `signal / noiseFloor` for stable linear gain or a baseline delta for a fixed offset. **0 runtime calls** is a complete solution. Use `save-only` if only sync is needed.
2. Check for occlusion, clipped audio, clock gaps and uncalibrated absolute units. Return `insufficient`, mark the result unverified and request the missing evidence locally (0 calls).
3. Delegate only fresh phrasing, exceptions, mid-stream corrections, references or ambiguity that survives normalization. Create `O4O2.delegate({ client: taskId, evaluate, outbound, verify })` or `ai.delegate({ evaluate, outbound, verify })` once per decision. Feed edits to `step`. Return `resolved`, `insufficient` or `delegate` with evidence and a fallback. Limit each action to one bounded call. Default `latest` aborts pending work, so ignore `superseded` results. Use `discrete` for independent actions.
4. The developer chooses `outbound`. Use `"none"` for offline work with bundled code, `outbound(evidence)` to select or redact (return `null` to defer), or `"allow"` (default) for approved text or `light_vision` messages. Verify references and permitted actions before accepting a proposal. Preserve the original on failure.
5. Before handoff, [replay three groups](https://4o2.org/docs/open-use.md#delegate-one-decision) with approved fixtures. A change in gain, lighting or wording should yield the **same** result when irrelevant. A target change must yield a **different** result. Occluded or missing evidence must **defer** with 0 calls.

### Local models and paired devices

**If input must never fall back to cloud inference, set `localPolicy: 'local-only'`.** Handle `local_unavailable` with an on-device fallback or stop. The default `auto` permits cloud inference. A registered task can still need a network request for its public specification. For offline text, bundle the SDK and instructions, configure a trusted engine and use `O4O2.ask(task, input, { localPolicy: 'local-only' })`. SDKs supporting `localTask` also accept `O4O2.connect(taskId, { localPolicy: 'local-only', localTask: task, local })` with a configured runtime.

`outbound` decides what evidence reaches a client. `localPolicy` decides where that client runs inference (`auto`, `local-only`, or `cloud-only`). Pass the configured client to `O4O2.delegate({ client: ai, evaluate, outbound, verify })` or use `ai.delegate(...)` to retain its policy. `4o2 plan --local-only` and `--outbound` only plan permissions. They do not publish a task specification, install a model, pair a device, or configure the browser. See the full [local compute guide](https://4o2.org/docs/local-compute.md).

- **Publish only with the owner's consent.** For an active, text-compatible `t1-lite` task, publish its prompt and output rules with `localBrowserAi: true` (and optional `localLanguages` from `en`, `zh`, `ja`, `es`, `de`, `fr`) in an owner-authorized `POST /v1/dev/setup`, `POST /v1/dev/apps/:appId/slots`, or `/dev` task settings. The SDK fetches `GET /v1/tasks/:taskId/local-spec?v=2` (required for label tasks) and enforces exact label normalization and supported JSON Schema assertions locally. Keep secrets out of prompts and schemas. For Chinese (`zh`), use a capable external local model — the Chrome Prompt API skips `zh` declarations and Han-only input.
- **Direct local engines (`Ollama` & OpenAI-compatible):**
  ```js
  O4O2.configureLocal({ kind: "ollama", model: "qwen2.5:7b", localPolicy: "local-only" })
  const ai = O4O2.connect(taskId)
  const result = await ai.run("Export leaves a blank page.")
  ```
  For LM Studio, `llama-server`, or vLLM, pass `{ local: { kind: "openai-compat", baseUrl: "http://127.0.0.1:8080", model: "my-model" }, localPolicy: "local-only" }`. Never ship a provider key in HTML.
- **Paired `4o2-drive.v1` companion:** Pair from a user action. In a trusted app, call `const device = O4O2.pairDevice(codeFromUser)`. Inspect pairings with `O4O2.listPairedDevices()` and remove them with `O4O2.unpairDevice(device.deviceId)`. Never place a pairing code or bundle in URLs, logs, prompts, or builds. The SDK prefers certificate-pinned WebTransport (`serverCertificateHashes`) and falls back to eligible HTTPS or loopback HTTP. Drive’s self-signed leaf certificate lasts about 13 days. Re-pair pinned clients after rotation, which can start with under 48 hours remaining. Address changes can trigger earlier rotation.
- **Streaming & fallback boundaries:** Built-in local adapters run single-turn plain text through `run()` (`chargedUnits: 0`). `stream()` is cloud-only and rejects with `local_unavailable` under `local-only`. Use `cloud-only` to bypass local inference.

## Legacy delivery targets

First identify the intended deliverable. Keep an existing working provider or offline-only path intact. Reuse public IDs for the matching build. Avoid creating a project on each visitor's device.

- For a standalone HTML file, use a separate limited task without a URL, or `4o2 sync --target file` with an existing manifest. Read `4o2.file.public.json` at build time and embed only the public task ID in the file. No login, cloud saves or heavy tasks on this path.
- For a site, use the actual target URL and `4o2.public.json`. On itch.io, include the game slug. Keep file and website IDs separate so previously shared files still work.
- In a Unity Web build, connect the existing action and accept only dialogue text from the model. Leave all outcomes to the game. Keep existing native providers and cancel outstanding turns before switching speakers.

For these legacy targets only, generate the private credential locally or use the standalone CLI. Skip this section after quickstart.

```sh
# Option A — Direct HTTP (zero Node dependency; omit "url" for Tier 0 open-origin, or include "url" for Tier 1):
set +x
OWNER_TOKEN=$(openssl rand -hex 32) # store privately outside repo
printf 'Authorization: Bearer %s\n' "$OWNER_TOKEN" |
curl -sS -X POST https://4o2.org/v1/dev/setup -H @- \
  -H "content-type: application/json" -d '{"name":"My App","task":"Reply concisely in character."}'
# Option B — Optional Node CLI (multi-task sync, JSON Schema & terminal preview):
# Install once with curl -fsSL https://4o2.org/install.sh | sh
4o2 init -y --json --target file
# For a hosted project instead, pass --url https://your-project.example in place of --target file.
```

The SDK, CLI, web form and templates are optional. Use the HTTP API in your existing project structure and edit the task instructions as needed. Creating a task does not require submitting a draft. See the [HTTP contract](https://4o2.org/docs/ai-guide.md) for direct calls and task edits.

**If you choose the CLI:**

- Define named tasks (`t1-lite`, `t2-core`, or `t3-deep`), `system_prompt`, `modality` (`text`, `strict_json`, `light_vision`), and `max_tokens_cap` in `4o2.json`, then run `4o2 sync --json`.
- Test from terminal with `4o2 test <slot> --input "..." --json`.
- Promote a localhost site with `4o2 ship https://app.example`. To add a site alongside a portable file, use `4o2 sync --url https://app.example`.
- Use the whole itch.io page URL and a separate output per game, e.g. `4o2 sync --url https://creator.itch.io/game --out game.public.json`. Preserve existing native providers. Verify the final Web build inside the real embedded preview before reporting it as playable.
- **Secret hygiene:** Commit only public `app_id` and `taskId` values. Ensure any owner token / private state file is gitignored and excluded from client bundles. [Setup contract](https://4o2.org/docs/setup.md)

## Browser execution and optional sign-in

Load `https://4o2.org/v1/4o2.js` (`window.O4O2`) or import `https://4o2.org/v1/4o2.mjs`:

```js
import O4O2 from "https://4o2.org/v1/4o2.mjs";

const ai = O4O2.connect(taskId); // single ID ({ appId, taskId } also supported); runs silently by default
const res = await ai.run(input); // plain text, { messages }, or { stream: true }
```

### Core Auth & Friction Rules (Mandatory)

1. **Everyday tasks (`t1-lite`, `t2-core`) are silent by default.**
   - `O4O2.connect(taskId)` (and `{ appId, taskId }` or `localhost` `{ task: "..." }`) defaults to `authMode: "silent"`. The first buffered call can go straight to `POST /v1/run` in a signed request. The SDK caches a 24-hour device-bound ES256 DPoP grant in IndexedDB (with in-memory fallback on `file://` or sandboxed iframes). Users experience **zero sign-in popups**. For direct HTTP, sign the device-grant request with DPoP, then send the grant as Bearer with a fresh DPoP proof including `ath` on `/v1/run`. Managed public tasks use memory-only grants.
2. **Heavy tasks (`t3-deep`) require Passkey verification at a natural UI point.**
   - Shared-pool `t3-deep` tasks (deep literary prose, complex reasoning) reject silent device grants with `401` (`error.code === "connection_required"`) while keeping the silent grant valid for `t1-lite`/`t2-core`.
   - Choose the right step-up pattern for the host:
     - **Games & fullscreen/immersive experiences:** Never pop a dialog mid-scene. Keep `ai.run(...)` silent, fall back gracefully if unverified, and place an explicit `"Connect with 4O2"` action on the title screen, pause menu, or settings (`await ai.ensureAuthorized({ minAssurance: "passkey" })`). Check `ai.isSavedAccount()` to display connected status.
     - **Utility web apps, editors & `chrome-extension://<id>` MV3 panels:** Pass `{ autoAuthorize: true }` on the explicit heavy-action button (`await ai.run(input, { autoAuthorize: true })`) so clicking that heavy action upgrades the silent session in place (`upgrade_grant` preserves the exact same `sub`) via an in-page modal (Chromium/Firefox) or popup (Safari).
     - **Native / SwiftUI / Desktop / Godot / Unity:** Use system browser + loopback (`127.0.0.1` ephemeral port) or custom scheme with PKCE `S256` + ES256 DPoP (`https://4o2.org/llms-full.txt`), persisting the 30-day grant in OS Keychain/credential store.
3. **Never loop popups on user cancel.**
   - If the user dismisses Passkey verification (`error.code === "access_denied"`), preserve their input/state (or run local fallback) and stop—never re-trigger `ensureAuthorized()` automatically on the next keystroke.
4. **Keep & share (cross-device cloud saves) are user-initiated, in the developer's own words.**
   - Use the same `O4O2.connect(taskId)` client for Passkey, profile and save calls. Saves are scoped per user per `appId` (one JSON value ≤ 64KB / `65,536` UTF-8 bytes shared across all task slots of that app; store `{ slots: { 1: ..., 2: ... } }` inside that JSON if the game needs multiple save slots).
   - **Hydrate & check status:** Call `await ai.getSession()` on startup (`{ grantId, appId, sub, scope, tokenType, assurance, expiresAt } | null`) to hydrate IndexedDB, then check synchronous `ai.isSavedAccount()` (`boolean`, `true` when Passkey-linked). Before `keep()`, `save()` and `load()` reject locally with `{ code: "keep_required", status: 403 }` and open nothing.
   - **Wire BOTH Save and Second-Device Load:**
     - **Save control:** `if (!ai.isSavedAccount()) await ai.keep(); const savedAt = await ai.save(state);` (`keep()` upgrades a first-time silent visitor in place keeping the same `sub`; `save(state)` returns Unix ms `savedAt`, `save(null)` deletes and returns `null`, `>64KB` rejects with `413 save_too_large`).
     - **Load control (works on a brand-new second device):** `if (!ai.isSavedAccount()) await ai.keep({ entry: "signin" }); const state = await ai.load();` — on a new device, `keep()` signs into the existing Passkey and adopts that account's existing `sub` (**never overwriting** the saved progress), and `ai.load()` returns your unwrapped JSON directly (`null` when no save exists yet). Ignore `error.code === "access_denied"` cleanly.
   - **Profile & Native HTTP:** `await ai.requestProfile({ fields: ["nickname", "locale"], reason })` shows `reason` verbatim on the 4o2.org consent card; `await ai.getProfile()` returns `{ nickname, locale } | null` (never ask for email). Native/engine apps holding a PKCE Passkey grant call `POST /v1/me` (`{ app_id }` → `{ sub, assurance, profile, saved_at }`), `POST /v1/me/save` (`{ app_id, data }` → `{ saved_at }`), and `POST /v1/me/load` (`{ app_id }` → `{ data, saved_at }`) with `Authorization: Bearer <grant>` and a fresh `DPoP` proof.
   - **Save-only apps & offline portable export/import:** Apps with zero LLM calls can register with `POST /v1/dev/setup` `{ mode: "save-only", name, url }` and call `O4O2.connect(appId)`. Use `ai.saveLocal(data)` / `ai.loadLocal()` for immediate offline storage, `await ai.loadWithMeta()` to compare local vs cloud timestamps, and `ai.exportSave(data)` / `ai.downloadSave(data)` / `await ai.importSave(file, { allowCrossApp })` for 100% offline `4o2-save-v1` files. Guide: `https://4o2.org/docs/portable-save.md` · Demo: `https://4o2.org/portable-save`.
   - **Hard-capped public trials:** Developers can enforce a fail-closed per-app spending/call cap via `PUT /v1/dev/apps/:appId/trial-cap` (`maxUnits`/`maxUsd`, `maxCalls`, `active`, `expiresAt`). Exhausted trials return silent non-retryable `429 trial_cap_exhausted` (`action: "fallback"`). Inspect non-sensitive status via `await ai.trialStatus()`. Guide: `https://4o2.org/docs/trial-cap.md`.
   - **Placement:** Put save/load controls at natural pauses: end credits (author credit first, then a quiet `AI supported by 4O2`), a save point, or settings. 4O2 renders no button of its own, so write labels in the host's voice.

For [local models and paired devices](#local-models-and-paired-devices), check `validatorVersion: 2` and reject labels outside the published list. Fetching `local-spec?v=2` sends no user input.

`await ai.probeLocal()` checks availability without running the task. Explicit runtimes wait for the public spec. In auto mode a cold Chrome run can go straight to the cloud. Use `await ai.warm()` or `ai.run(input, { localFirst: "wait" })` to wait for the spec. Check the actual result’s `source` (for example `local-browser-ai` or `local-ollama`). A successful built-in local run incurs zero charged units. Only `local-only` prevents automatic cloud fallback.

Mock local success, rejection and cloud fallback in tests.

## Performance and testing

SDK errors preserve `status` and `code`. Check `help.next` when available. Read `err.action` for the server’s action or the SDK hint (`retry`, `connect`, `fallback`, `fix_config`, `cancelled`). `err.retryable` is true for transient 429, 502, service outages and a model’s `400 output_schema` mismatch. Policy pauses, misconfiguration and invalid input are non-retryable. Keep the input and use a local result or offer a later retry.

Default `run()` and `stream()` never open a popup, modal or redirect, including when a task requires a stronger grant. Start sign-in from a user control. An explicit `save(data)` stores the supplied JSON for that user and app.

For an independent remix, set your target in the public `4o2.json` task spec and run `4o2 fork`. It writes new task IDs to the selected public output using its own private credential.

Before handing over a build, open the actual file or hosted preview without the author's session. Test two distinct interactions with synthetic inputs. Check that the second answer reaches the right screen. Test cancellation and loss of connectivity without spending more capacity. Report what was verified, including whether execution used a mock, a local model or the hosted API. A routing check alone only estimates availability.

- **SSE + `@@META@@` tail (`modality: "text"`).** `strict_json` buffers the entire model output to validate the JSON schema before returning (`400 schema_requires_buffer` if `stream: true`). For streamed text with 1–2 structured flags, register `modality: "text"`, stream via `{ stream: true }`, emit `\n@@META@@\n{"flag":"..."}` on the final line, and strip from `@@` (including truncated tails) before rendering.
- **Tier split & reasoning token headroom.** Route high-frequency intent parsing or state classification to silent `t1-lite` `strict_json` (`max_tokens_cap: 180–260`) and reserve `t2-core`/`t3-deep` `text` for visible prose. Shared-pool models may allocate tokens to hidden reasoning before visible output; size `max_tokens_cap` with headroom (`600–1100` on deep text slots, `200+` on light slots rather than `32–64`) so visible output is never starved. Put static worldbooks/rules in `sharedContext` for upstream prefix-cache reuse.
- **Deterministic state, fog-of-war `context` & cross-model voice (games & stateful apps).** Keep inventory, puzzle locks, and win rules in local code, passing only verified outcomes in `context`. Filter `context` strictly to what the active persona has observed so far (omit unvisited rooms, unopened container contents, and secret codes from error formulas; list unexplored areas as unknown so the model admits uncertainty rather than spoiling twists). Anchor character voice across pool failovers with 2–3 `user`/`assistant` turns in `messages`, forbid inventing fake lore for unrecognized player slang/props, and pass the user's unmodified phrasing to `ai.run()` (keep fuzzy/phonetic helpers strictly for local lookup tables). [Stateful apps guide](https://4o2.org/docs/stateful-apps.md)
- **Data handling.** A signed draft creates no hosted task definition. A remote provider processes the instructions and input under its own retention policy. Registration stores the task instructions. Explicit saves and profile updates also persist. Users manage connections at `https://4o2.org/connections`.
- **Mock 100% of automated test suites.** In Vitest, Jest, or Playwright tests, always mock the 4O2 transport locally. Never send automated headless browser loops against live `https://4o2.org` routes, which will trigger anti-abuse rate/crowd guards. Verify one silent run, one `connection_required` step-up, one `access_denied` cancel, and one `429` retry/fallback in your mocked suite.

- **Creative-coding sketches (p5.js, OpenProcessing, Processing).** Call `ai.run()` from events such as `mousePressed`, `keyPressed`, or a finished capture, never inside `draw()`, which repeats every frame. A forked public sketch keeps using the original creator's app ID; per-app daily limits protect the shared pool, and the forker can register their own IDs anytime.

References: [Complete recipes](https://4o2.org/llms-full.txt) · [Trial cap](https://4o2.org/docs/trial-cap.md) · [Portable save](https://4o2.org/docs/portable-save.md) · [Stateful apps & games](https://4o2.org/docs/stateful-apps.md) · [HTTP contract](https://4o2.org/docs/ai-guide.md) · [Branding](https://4o2.org/docs/connect.md) · [Live pool capacity](https://4o2.org/pool)
