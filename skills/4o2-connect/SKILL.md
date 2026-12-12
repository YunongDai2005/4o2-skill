---
name: 4o2-connect
description: Help someone reuse a method, keep progress, invite one tester or connect an online task with 4O2. Start from the interaction in any host, including a file or physical installation.
---

# 4O2 Connect — Autonomous Integration Skill

**Two-line browser fast path.** Load `https://4o2.org/v1/4o2.js` and use the public `taskId` in a browser module.
```js
const app = O4O2.connect("YOUR_TASK_ID")
const { outputText } = await app.run(input)
```
Choose one command for a new task.
- `4o2 quickstart --service --task "Summarize one note."` creates a server task and saves a single-task Run Key. `4o2 init --service` is an alias. Choose `--target-runtime node|python|openai|curl|roblox`.
- `4o2 quickstart --web --task "Summarize one note."` creates a silent, signed browser task. Verify in the browser. Ship only the task ID.
- `4o2 quickstart --public-keyless --task "Summarize one note."` permits **anyone** to call the task. Send `{"taskId":"TASK_ID","input":"Meeting at eight."}` to `POST /v1/run` without Authorization or DPoP.
Use `--name` for a separate project, `--base-url` for a custom origin, `--no-smoke` to skip the one sample call or `--json` for IDs, file references and a snippet. The CLI creates the owner credential locally. Keep both 0600 files private. Use the printed export command with shell tracing off. Never place secrets in clients, logs, source or prompts.
Run `4o2 doctor --app-id APP_ID --task-id TASK_ID --json` for the revision, matching keys, supply, quarantines, blockers and next command. Omit the IDs when one local project matches.

**Fastest path (pick what fits the developer's goal):**
1. **Private temporary trial (1 command, no project needed):** run `4o2 preview --task "..." --calls 10 --minutes 60` and keep the generated HTML/ticket private (never paste tickets into chats, logs, or repos).
2. **Zero-LLM portable cloud saves:** run `4o2 init -y --save-only --url https://...`; you can attach an AI task later on the same `appId` without disrupting saves.
3. **Optional pre-flight / local-only mode:** if unsure whether online calls are needed, run `4o2 plan --json` or use bundled `O4O2.plan` / `O4O2.use({ localOnly: true, execute })` ([open-use guide](https://4o2.org/docs/open-use.md)). Never upload private input on a local-only failure, and confirm data destination before sending user input online.


## Choose access by runtime capability
- **Setup.** With the owner Bearer, `POST /v1/dev/apps/setup` with `{"accessMode":"service_only","name":"Notes","task":"Summarize one note."}`. Use the returned `taskId` (alias `slot_id`) for `allowedTasks` at `POST /v1/dev/apps/:appId/run-keys` with `"supplyScope":"shared_cyclic_only"`. Send only the Run Key as Bearer to server inference routes.
- **Defaults.** New `service_only` and `public_task` apps default to `policyMode: "abundance"`. An explicit `platformBudget` without a mode selects `capped`, as does `policyMode: "capped"`. Existing projects keep their policy. Owner limits, task checks and available supply still apply. Only `public_task` with explicit `publicKeyless: {"enabled":true}` permits anonymous calls.
- **Task Chat v2.** Use `base_url="https://4o2.org/v1"`, `api_key=RUN_KEY`, `max_retries=0` and Chat Completions with `model=taskId` from `GET /v1/models`. `POST /v1/chat/completions` accepts 1–24 text turns (user/assistant history, last user) within 65,536 bytes. Keep the task prompt on the server. Omit system/developer roles, tool calls, functions and format overrides.
- `temperature` (0–2), `top_p` (0–1), `presence_penalty` and `frequency_penalty` (−2 to 2) are validated and ignored. Read `X-4O2-Ignored-Params`. Use `n:1`, `store:false`, `tools:[]` and either `max_tokens` or `max_completion_tokens` (1–32768, clamped to task cap). Nulls for these fields are omitted. Use `error.param` to fix rejected requests.
- **Delivery.** Chat `stream: true` returns SSE. Only then may you add `stream_options: {"include_usage":true}`. Default `streamProfile: "strict"` checks the full answer before sending chunks (`X-4O2-Delivery: buffered`). Only plain text dialogue may opt into `--stream-profile progressive_prefix`. JSON and schema tasks require strict delivery. Discard partial output on error or missing `[DONE]`. Use a stable `Idempotency-Key` for the same operation across retries.
- **Task boundary.** Trigger one bounded task per event. Avoid unrestricted forwarding and unattended loops. Keep the input on failure. Stop automatic retries on 403 and review `GET /v1/dev/apps/:appId/immune` with the owner credential. For 503 check supply and offer a local fallback.

**Roblox Luau** — Run `4o2 quickstart --service --target-runtime roblox`. Enable HTTP in Studio and import the Run Key into a server secret named `FOUR_O_TWO_RUN` restricted to `4o2.org`.
```lua
local h = game:GetService("HttpService")
local ok, answer = pcall(function()
    local res = h:RequestAsync({Url="https://4o2.org/v1/run", Method="POST", Headers={Authorization=h:GetSecret("FOUR_O_TWO_RUN"):AddPrefix("Bearer "), ["Content-Type"]="application/json"}, Body=h:JSONEncode({taskId="TASK_ID", input="Meeting at eight."})})
    if res.Success then return h:JSONDecode(res.Body).outputText end
end)
if ok and answer then print(answer) else warn("4O2 unavailable") end
```

## Service boundary and legacy URL setup (Check First)

4O2 maintains a shared public AI pool that apps can use directly. Public projects and live or physical art installations are welcome. Use the pool for bounded tasks tied to a specific interaction, such as a button press, a game turn, or an installation event. Unattended bulk processing and autonomous coding loops fall outside that scope. Capacity is limited and varies. See [live pool capacity](https://4o2.org/pool).

4O2 charges no fees or revenue share. Tips, ordinary ads, and one-time paid games and tools are welcome. Keep 4O2 capacity out of per-call charges, paid AI subscription tiers, and API resale.

- **Tier 0 — Open-Origin Task (`url` omitted):** `POST https://4o2.org/v1/dev/setup` with `{"name":"...","task":"..."}` returns a `taskId` (also `slot_id`) that runs silently from **any** origin, `localhost`, `file://`, Unity/Godot mod, Python script, or Raspberry Pi using a limited portion of the shared pool.
- **Tier 1 — Public Project URL (`url` supplied):** Supplying `"url":"https://..."` (website, GitHub, itch.io, or store URL) gives the project access to more of the shared pool and enables Passkey OAuth (`keep()` / `save()` / `load()`).

## Step 1 — Inspect the Host Project Before Proposing Code

1. Inspect the workspace's runtime, UI aesthetic, existing AI calls, and user flow (or what you already know from conversation/memory).
2. Map 4O2 capabilities (`input`, multi-turn `messages`, SSE `stream`, schema-validated `strict_json` `outputJson`, `light_vision`, local-first `preferLocal`, per-app `sub`) onto concrete features, characters, or actions in *this specific project*.
3. Respect the host's visual design: do **not** bolt extra toolbars, badges, or login banners onto minimal or classic UIs (reference implementation: `https://4o2.org/games/counterfeit-monkey/`). If multiple UX flows are possible, confirm your 3-bullet plan with the developer before editing.
4. An `AI supported by 4O2` credit (linking `4O2` to `https://4o2.org/`) is optional. Offer it once; if the developer wants it, place one quiet line where credits already live (about page, end credits, settings, or footer) in the host's own type. If it clashes with the design, leave it out: the only hope is that 4O2 helps more people discover the work.

## Step 2 — Provision a Task ID only for a lasting online task

First identify the intended deliverable. Keep an existing working provider or offline-only path intact. Reuse public IDs for the matching build. Avoid creating a project on each visitor's device.

- For a standalone HTML file, use a separate limited task without a URL, or `4o2 sync --target file` with an existing manifest. Read `4o2.file.public.json` at build time and embed only the public task ID in the file. No login, cloud saves or heavy tasks on this path.
- For a site, use the actual target URL and `4o2.public.json`. On itch.io, include the game slug. Keep file and website IDs separate so previously shared files still work.
- In a Unity Web build, connect the existing action and accept only dialogue text from the model. Leave all outcomes to the game. Keep existing native providers and cancel outstanding turns before switching speakers.

Provision directly over HTTP or via the optional Node CLI:

```sh
# Option A — Direct HTTP (zero Node dependency; omit "url" for Tier 0 open-origin, or include "url" for Tier 1):
set +x
OWNER_TOKEN=$(openssl rand -hex 32) # store privately outside repo
printf 'Authorization: Bearer %s\n' "$OWNER_TOKEN" |
curl -sS -X POST https://4o2.org/v1/dev/setup -H @- \
  -H "content-type: application/json" -d '{"name":"My App","task":"Reply concisely in character."}'
# Option B — Optional Node CLI (multi-task sync, JSON Schema & terminal preview):
# Use the current CLI from https://4o2.org/install for these delivery options.
4o2 init -y --json --target file
# For a hosted project instead, pass --url https://your-project.example in place of --target file.
```

The SDK, CLI (`curl -fsSL https://4o2.org/install | sh` or `npm create 4o2`), web form, and templates are optional. Use the HTTP API in your existing project structure and edit the task instructions as needed. Creating a task does not require submitting a draft. See the [HTTP contract](https://4o2.org/docs/ai-guide.md) for direct calls and task edits.

**If you choose the CLI:**

- Define named tasks (`t1-lite`, `t2-core`, or `t3-deep`), `system_prompt`, `modality` (`text`, `strict_json`, `light_vision`), and `max_tokens_cap` in `4o2.json`, then run `4o2 sync --json`.
- Test from terminal with `4o2 test <slot> --input "..." --json`.
- Promote a localhost site with `4o2 ship https://app.example`. To add a site alongside a portable file, use `4o2 sync --url https://app.example`.
- Use the whole itch.io page URL and a separate output per game, e.g. `4o2 sync --url https://creator.itch.io/game --out game.public.json`. Preserve existing native providers. Verify the final Web build inside the real embedded preview before reporting it as playable.
- **Secret hygiene:** Commit only public `app_id` and `taskId` values. Ensure any owner token / private state file is gitignored and excluded from client bundles. [Setup contract](https://4o2.org/docs/setup.md)

## Step 3 — Wire Silent-by-Default Execution & Natural Heavy-Task Step-Up

Load `https://4o2.org/v1/4o2.js` (`window.O4O2`) or import `https://4o2.org/v1/4o2.mjs`:

```js
import O4O2 from "https://4o2.org/v1/4o2.mjs";

const ai = O4O2.connect(taskId); // single ID ({ appId, taskId } also supported); runs silently by default
const res = await ai.run(input); // plain text, { messages }, or { stream: true }
```

### Core Auth & Friction Rules (Mandatory)

1. **Everyday tasks (`t1-lite`, `t2-core`) are silent by default.**
   - `O4O2.connect(taskId)` (and `{ appId, taskId }` or `localhost` `{ task: "..." }`) defaults to `authMode: "silent"`. The SDK silently mints and caches a 24-hour device-bound ES256 DPoP grant in IndexedDB (with in-memory fallback on `file://` or sandboxed iframes). Users experience **zero sign-in popups**. For direct HTTP, sign the device-grant request with DPoP, then send the grant as Bearer with a fresh DPoP proof including `ath` on `/v1/run`. Managed public tasks use memory-only grants.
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

For a text-compatible `t1-lite` task whose instructions and schema may be public, set `localBrowserAi: true` in `POST /v1/dev/setup` or `POST /v1/dev/apps/:appId/slots`. `GET /v1/tasks/:taskId/local-spec` serves the opted-in version. `localLanguages` defaults to `["en"]` and accepts en, ja, es, de and fr. The same two-line integration uses Chrome `LanguageModel` for ready, validated single-turn runs and silently falls back to the 4O2 cloud pool. A local result has `source: "local-browser-ai"`, zero charged units and no inference POST. `await ai.probeLocal()` checks readiness without creating a session. Only opt in with the task owner’s consent to publish the instructions. Mock both execution paths in automated tests.

## Step 4 — Apply Production Performance & Testing Guardrails

SDK errors preserve `status` and `code`. Read `err.action` for the server’s action or the SDK hint (`retry`, `connect`, `fallback`, `fix_config`, `cancelled`). `err.retryable` is true for transient 429, 502, service outages and a model’s `400 output_schema` mismatch. Policy pauses, misconfiguration and invalid input are non-retryable. Keep the input and use a local result or offer a later retry.

Default `run()` and `stream()` never open a popup, modal or redirect, including when a task requires a stronger grant. Start sign-in from a user control. The gateway retains zero inference prompts or outputs. An explicit `save(data)` stores the supplied JSON for that user and app.

For an independent remix, set your target in the public `4o2.json` task spec and run `4o2 fork`. It writes new task IDs to the selected public output using its own private credential.

Before handing over a build, open the actual file or hosted preview without the author's session. With synthetic inputs and permission to use the service, run two distinct interactions. Check that the second answer reaches the right screen. Test cancellation and loss of connectivity without spending more capacity. Report what was verified, including whether execution used a mock, a local model or the hosted API. A routing check alone only estimates availability.

- **SSE + `@@META@@` tail (`modality: "text"`).** `strict_json` buffers the entire model output to validate the JSON schema before returning (`400 schema_requires_buffer` if `stream: true`). For streamed text with 1–2 structured flags, register `modality: "text"`, stream via `{ stream: true }`, emit `\n@@META@@\n{"flag":"..."}` on the final line, and strip from `@@` (including truncated tails) before rendering.
- **Tier split & reasoning token headroom.** Route high-frequency intent parsing or state classification to silent `t1-lite` `strict_json` (`max_tokens_cap: 180–260`) and reserve `t2-core`/`t3-deep` `text` for visible prose. Shared-pool models may allocate tokens to hidden reasoning before visible output; size `max_tokens_cap` with headroom (`600–1100` on deep text slots, `200+` on light slots rather than `32–64`) so visible output is never starved. Put static worldbooks/rules in `sharedContext` for upstream prefix-cache reuse.
- **Deterministic state, fog-of-war `context` & cross-model voice (games & stateful apps).** Keep inventory, puzzle locks, and win rules in local code, passing only verified outcomes in `context`. Filter `context` strictly to what the active persona has observed so far (omit unvisited rooms, unopened container contents, and secret codes from error formulas; list unexplored areas as unknown so the model admits uncertainty rather than spoiling twists). Anchor character voice across pool failovers with 2–3 `user`/`assistant` turns in `messages`, forbid inventing fake lore for unrecognized player slang/props, and pass the user's unmodified phrasing to `ai.run()` (keep fuzzy/phonetic helpers strictly for local lookup tables). [Stateful apps guide](https://4o2.org/docs/stateful-apps.md)
- **Zero-retention privacy facts.** Gateway inference runs strictly in memory (zero prompt, completion, image, or IP storage; `store: false` sent to OpenAI and Gemini; per-app isolated `sub` with zero email). The only stored user data is what a person explicitly keeps (nickname, language, save), deleted when they disconnect the app. Users manage connections at `https://4o2.org/connections`.
- **Mock 100% of automated test suites.** In Vitest, Jest, or Playwright tests, always mock the 4O2 transport locally. Never send automated headless browser loops against live `https://4o2.org` routes, which will trigger anti-abuse rate/crowd guards. Verify one silent run, one `connection_required` step-up, one `access_denied` cancel, and one `429` retry/fallback in your mocked suite.

- **Creative-coding sketches (p5.js, OpenProcessing, Processing).** Call `ai.run()` from events such as `mousePressed`, `keyPressed`, or a finished capture, never inside `draw()`, which repeats every frame. A forked public sketch keeps using the original creator's app ID; per-app daily limits protect the shared pool, and the forker can register their own IDs anytime.

References: [Complete recipes](https://4o2.org/llms-full.txt) · [Trial cap](https://4o2.org/docs/trial-cap.md) · [Portable save](https://4o2.org/docs/portable-save.md) · [Stateful apps & games](https://4o2.org/docs/stateful-apps.md) · [HTTP contract](https://4o2.org/docs/ai-guide.md) · [Branding](https://4o2.org/docs/connect.md) · [Live pool capacity](https://4o2.org/pool)
