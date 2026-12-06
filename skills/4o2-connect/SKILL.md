---
name: 4o2-connect
description: Autonomous agent workflow to integrate 4O2 silent-by-default AI execution and natural Passkey step-up into human-facing software—games, creative tools, Web, Manifest V3, SwiftUI, desktop, game mods, hardware installations, or CLI.
---

# 4O2 Connect — Autonomous Integration Skill

You are integrating `4o2.org` (free, open, non-commercial shared LLM pool) on behalf of a developer. Do the provisioning and code wiring yourself rather than instructing the human to fill out web forms.

## Service Boundary & Two-Tier Onboarding (Check First)

4O2 itself is a free, open, and non-commercial service (zero fees, zero revenue share). Free projects, tips ("Buy Me a Coffee", itch.io pay-what-you-want), ordinary ads, and one-time paid indie games or tools are all welcome; the only commercial rule is **never sell 4O2 capacity itself** (no per-call charges, paid AI subscription tiers, or API resale). Instead of policing app categories at the door, 4O2 enforces physical backend guardrails (~8KB input envelope, explicit `max_tokens_cap`, DPoP + adaptive budgets; autonomous multi-step coding loops and unattended bulk batch jobs do not fit):

- **Tier 0 — Open-Origin Task (`url` omitted):** `POST https://4o2.org/v1/dev/setup` with `{"name":"...","task":"..."}` returns a `slot_id` (`taskId`) that runs silently from **any** origin, `localhost`, `file://`, Unity/Godot mod, Python script, or Raspberry Pi exclusively on zero-marginal-cash cyclic pools.
- **Tier 1 — Public Project URL (`url` supplied):** Supplying `"url":"https://..."` (website, GitHub, itch.io, or store URL) unlocks full multi-pool routing, crowd-scaled quotas, and Passkey OAuth (`keep()` / `save()` / `load()`).

## Step 1 — Inspect the Host Project Before Proposing Code

1. Inspect the workspace's runtime, UI aesthetic, existing AI calls, and user flow (or what you already know from conversation/memory).
2. Map 4O2 capabilities (`input`, multi-turn `messages`, SSE `stream`, schema-validated `strict_json` `outputJson`, `light_vision`, local-first `preferLocal`, per-app `sub`) onto concrete features, characters, or actions in *this specific project*.
3. Respect the host's visual design: do **not** bolt extra toolbars, badges, or login banners onto minimal or classic UIs (reference implementation: `https://4o2.org/games/counterfeit-monkey/`). If multiple UX flows are possible, confirm your 3-bullet plan with the developer before editing.
4. An `AI supported by 4O2` credit (linking `4O2` to `https://4o2.org/`) is optional. Offer it once; if the developer wants it, place one quiet line where credits already live (about page, end credits, settings, or footer) in the host's own type. If it clashes with the design, leave it out: the only hope is that 4O2 helps more people discover the work.

## Step 2 — Provision a Task ID via HTTP or Optional CLI

Reuse existing IDs in `4o2.public.json` or `4o2.json` when present. Otherwise provision directly over HTTP (works in Python, Unity, C#, hardware, or Node) or via the optional Node CLI:

```sh
# Option A — Direct HTTP (zero Node dependency; omit "url" for Tier 0 open-origin, or include "url" for Tier 1):
OWNER_TOKEN=$(openssl rand -hex 32) # store privately outside repo
curl -sS -X POST https://4o2.org/v1/dev/setup -H "authorization: Bearer $OWNER_TOKEN" \
  -H "content-type: application/json" -d '{"name":"My App","task":"Reply concisely in character."}'
# Option B — Optional Node CLI (multi-task sync, JSON Schema & terminal preview):
npm create 4o2 -- init -y --json && npm create 4o2 -- sync --json
```

- Define named tasks (`t1-lite`, `t2-core`, or `t3-deep`), `system_prompt`, `modality` (`text`, `strict_json`, `light_vision`), and `max_tokens_cap` in `4o2.json`, then run `4o2 sync --json`.
- Test from terminal with `4o2 test <slot> --input "..." --json`.
- Promote production origin with `4o2 ship https://app.example` (`allow_localhost` remains enabled for local dev).
- **Secret hygiene:** Commit only public `app_id` and `task_id` / `slot_id` values. Ensure any owner token / private state file is gitignored and excluded from client bundles. [Setup contract](https://4o2.org/docs/setup.md)

## Step 3 — Wire Silent-by-Default Execution & Natural Heavy-Task Step-Up

Load `https://4o2.org/4o2.js` (`window.O4O2`) or import `https://4o2.org/4o2.mjs`:

```js
import O4O2 from "https://4o2.org/4o2.mjs";

const ai = O4O2.connect(taskId); // single ID ({ appId, taskId } also supported); runs silently by default
const res = await ai.run(input); // plain text, { messages }, or { stream: true }
```

### Core Auth & Friction Rules (Mandatory)

1. **Everyday tasks (`t1-lite`, `t2-core`) are silent by default.**
   - `O4O2.connect(taskId)` (and `{ appId, taskId }` or `localhost` `{ task: "..." }`) defaults to `authMode: "silent"`. The SDK silently mints and caches a 24-hour device-bound ES256 DPoP grant in IndexedDB (with in-memory fallback on `file://` or sandboxed iframes). Users experience **zero sign-in popups**. Native apps, mods, and Python/hardware scripts can call `POST /v1/oauth/device-grant` (`{ task_id }`) and `POST /v1/run` (`{ taskId, input }`) directly over HTTP.
2. **Heavy tasks (`t3-deep`) require Passkey verification at a natural UI point.**
   - Shared-pool `t3-deep` tasks (deep literary prose, complex reasoning) reject silent device grants with `401` (`error.code === "connection_required"`) while keeping the silent grant valid for `t1-lite`/`t2-core`.
   - Choose the right step-up pattern for the host:
     - **Games & fullscreen/immersive experiences:** Never pop a dialog mid-scene. Keep `ai.run(...)` silent, fall back gracefully if unverified, and place an explicit `"Connect with 4O2"` action on the title screen, pause menu, or settings (`await ai.ensureAuthorized({ minAssurance: "passkey" })`). Check `ai.isSavedAccount()` to display connected status, and `ai.getLastReceipt()` for zero-PII signed receipts.
     - **Utility web apps, editors & `chrome-extension://<id>` MV3 panels:** Pass `{ autoAuthorize: true }` on the explicit heavy-action button (`await ai.run(input, { autoAuthorize: true })`) so clicking that heavy action upgrades the silent session in place (`upgrade_grant` preserves the exact same `sub`) via an in-page modal (Chromium/Firefox) or popup (Safari).
     - **Native / SwiftUI / Desktop / Godot / Unity:** Use silent `/v1/oauth/device-grant` (`{ task_id }`) for `t1-lite`/`t2-core`, or system browser + loopback (`127.0.0.1` ephemeral port) / custom scheme with PKCE `S256` + ES256 DPoP (`https://4o2.org/llms-full.txt`) when passkey step-up is needed.
3. **Never loop popups on user cancel.**
   - If the user dismisses Passkey verification (`error.code === "access_denied"`), preserve their input/state (or run local fallback) and stop—never re-trigger `ensureAuthorized()` automatically on the next keystroke.
4. **Keep & share are user-initiated, in the developer's own words.**
   - `await ai.keep()` upgrades the silent visitor in place (same `sub`) so the work continues on every device linked to their passkey. Then `await ai.save(json)` (≤ 64KB per user per app; `null` deletes) and `await ai.load()` give no-backend works a cross-device save. Before `keep()`, both reject with `error.code === "keep_required"` without any prompt.
   - `await ai.requestProfile({ fields: ["nickname", "locale"], reason })` shows the developer's `reason` verbatim on the 4o2.org consent card, where the user types or clears each value; `await ai.getProfile()` returns `{ nickname, locale }` or `null`. Never ask for email.
   - Put these controls at natural pauses: the end of the experience (author credit first, then a quiet `AI supported by 4O2`), a save point, or settings. 4O2 renders no button of its own, so write the label in the host's voice (e.g. "Continue on another device").

## Step 4 — Apply Production Performance & Testing Guardrails

- **Real-time streaming requires `modality: "text"`.** `strict_json` buffers the entire model output to validate the JSON schema before returning (`400 schema_requires_buffer` if `stream: true`). For low-latency typewriter/conversational feel, register `modality: "text"`, stream via `{ stream: true }`, and append any small structured state after a delimiter (e.g. `\n@@META@@\n{...}`).
- **Leave token headroom for reasoning.** Shared-pool models may allocate tokens to hidden reasoning before visible output; avoid tiny `max_tokens_cap` values (prefer `200–550` over `32–64`) so visible output is never starved. Put shared static worldbooks/rules in `sharedContext` for upstream prefix-cache reuse.
- **Zero-retention privacy facts.** Gateway inference runs strictly in memory (zero prompt, completion, image, or IP storage; `store: false` sent to OpenAI and Gemini; per-app isolated `sub` with zero email). The only stored user data is what a person explicitly keeps (nickname, language, save), deleted when they disconnect the app. Users manage connections at `https://4o2.org/connections`.
- **Mock 100% of automated test suites.** In Vitest, Jest, or Playwright tests, always mock the 4O2 transport locally. Never send automated headless browser loops against live `https://4o2.org` routes, which will trigger anti-abuse rate/crowd guards. Verify one silent run, one `connection_required` step-up, one `access_denied` cancel, and one `429` retry/fallback in your mocked suite.

- **Creative-coding sketches (p5.js, OpenProcessing, Processing).** Call `ai.run()` from events such as `mousePressed`, `keyPressed`, or a finished capture, never inside `draw()`, which repeats every frame. A forked public sketch keeps using the original creator's app ID; per-app daily limits protect the shared pool, and the forker can register their own IDs anytime.

References: [Complete recipes](https://4o2.org/llms-full.txt) · [HTTP contract](https://4o2.org/docs/ai-guide.md) · [Branding](https://4o2.org/docs/connect.md) · [Live pool](https://4o2.org/v1/pool/status)
