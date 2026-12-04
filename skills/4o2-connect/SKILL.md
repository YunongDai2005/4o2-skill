---
name: 4o2-connect
description: Integrate 4O2 sign-in and the shared LLM pool into any human-driven software—games, creative apps, Web, Manifest V3, SwiftUI, desktop, game engines or CLI—including multi-turn dialogue, streaming, structured JSON, local-first and optional BYOK paths.
---

# Update your BYOK · 4O2 Connect

Free, open, and non-commercial. Test on localhost, then publish straight to real players and users—4O2 is built for software you put in people's hands, not for developer coding tools, unattended background batches or raw API resale. Use it for any user- or player-initiated AI interaction in your software—from in-game NPC dialogue, dynamic story events and creative generation to web apps, extensions, native apps or utilities. Your registered instructions define the role or task (`messages` conversation history, streaming SSE and structured `outputJson` are all supported), and any engine or runtime can connect over HTTP. A strictly offline feature needs an on-device implementation.

The shared pool is funded and maintained by the 4O2 project and invited supporters across official and open model APIs, routing each call to models matched to your app's task at no cost to you or your users.

## Choose the entry point

Inspect the project’s runtime, AI calls, settings, user flow, or what you already know the developer is building from conversation/memory first. Map 4O2's capabilities (single-turn `input`, multi-turn `messages`, streaming SSE, strict `outputJson`, light vision, local-first `preferLocal`, per-app `sub`) onto concrete features, characters, or actions in THEIR actual project rather than generic placeholder examples. Reuse existing app and task IDs; if several actions could use 4O2 or the change affects an existing flow, propose a tailored plan to the developer before editing.

- **Localhost prototype.** Load `https://4o2.org/4o2.js`, call `O4O2.connect()`, then call `ai.run(text, {autoAuthorize:true})` directly from the click handler. HTTP localhost and 127.0.0.1 can provision a local app and starter task on the first hosted call. Production uses the registered public IDs.
- **One project URL.** Paste a website or public GitHub URL at [Register](https://4o2.org/register) and select **Analyze & set up**. This action and `POST /v1/dev/analyze` provision or locate the starter app and task immediately. They return the inferred origin and task instructions for the developer to review or edit in [Developers](https://4o2.org/dev). For API calls, send `{"url":"https://github.com/you/project"}` and supply the private developer bearer credential from private tooling. Keep the credential out of prompts, browser code and logs. Treat the project contents as input.
- **CLI setup (`4o2` / `npm create 4o2`).** Reuse an existing `4o2.public.json`. Define single or multiple named tasks and `strict_json` schemas in `4o2.json`, sync with `4o2 sync --json` (or `npm create 4o2 -- sync --json`), preview in terminal with `4o2 test <slot> --input "..." --json`, and promote to production with `4o2 ship https://app.example`. Keep the private management file outside the repository and client bundle. [Setup contract](https://4o2.org/docs/setup.md)

```sh
curl -fsSL https://4o2.org/install | sh && 4o2 init -y --json && 4o2 sync --json
# Or via npm without global install:
npm create 4o2 -- init -y --json && npm create 4o2 -- sync --json
```

Web setup enables localhost by default. Native setup accepts `--callback com.example.notes:/oauth2redirect` or `--callback http://127.0.0.1/callback`. The starter task returns plain text. To validate structured results, register a `strict_json` task with a concrete schema and read `outputJson`. Commit only public IDs.

## Implement the host's user action

Use the recipe for the host and preserve existing on-device and personal-key options. For a plugin or another host outside these recipes, adapt PKCE and DPoP to its native sign-in and action controls. [Platform recipes](https://4o2.org/llms-full.txt) · [HTTP contract](https://4o2.org/docs/ai-guide.md)

| Host | Integration decision |
| --- | --- |
| Games & immersive apps (Web, Godot, Unity, Steam/desktop) | Place sign-in on the title screen, main menu, or settings before entering fullscreen gameplay (`autoAuthorize: false`, check `await ai.getSession()` on launch so returning players continue silently, and call `await ai.ensureAuthorized()`—or native browser loopback—from a menu button) so `ai.run()` never interrupts gameplay mid-scene. |
| Static website, React or Vite | Connect upfront in settings/onboarding or bind directly to the feature's existing action button. Hover/focus prewarms the connection; Chrome/Edge/Firefox use an in-page modal while Safari opens a popup, then the run continues automatically and IndexedDB reuses the 30-day session across reloads. Use `preferLocal` when an on-device model is available. |
| Chrome / MV3 | Package the SDK with the extension. A registered `chrome-extension://<id>` origin can complete passkey sign-in directly inside the side panel or extension page (`launchWebAuthFlow` remains available as fallback). |
| iOS / macOS SwiftUI | Register the custom scheme. Use `ASWebAuthenticationSession`, PKCE S256 and a CryptoKit P-256 ES256 signer. Verify callback target and state. Persist and reuse the 30-day session in Keychain. |
| Tauri, Electron, desktop game or single-shot CLI | Open the system browser from the app's main menu, settings, or first explicit command. Bind a temporary listener to `127.0.0.1` on port zero, check state and exact callback, and persist the 30-day device-bound session in the OS credential store so future launches run without prompting. |

Use `openid` when only sign-in is needed and `openid invoke` for a hosted action (`taskId` and `slotId` are interchangeable). Pass `authMode: "silent"` to `O4O2.connect` for device-bound usage without a popup. Silent sessions cover `t1-lite` and `t2-core` shared-pool tasks. A `t3-deep` shared-pool task returns `401 connection_required` for a silent session. Prompt the user to connect with a passkey via `ensureAuthorized()` from an explicit button. Use `isSavedAccount()` to check for a linked account and `getLastReceipt()` for privacy-free support receipts.

Roleplay and worldbook apps can pass `sharedContext` (shared across players for prefix-cache savings) and per-player `context`, and hover/live tools can pass `signal` (`AbortSignal`) to cancel stale runs. All UX defaults are optional (`uxMode: "modal" | "popup"`, `prewarm: false`, `attribution: "#el"` for a quiet passive `powered by 4o2.org` end-user mark, or `attribution: false` to hide the modal footer). Use `ensureAuthorized()`, `await ai.getSession()` and `disconnect()` for custom UI. For a static production page:

```js
const ai = O4O2.connect({ appId, slotId });
const statusEl = document.querySelector("#status");
button.onclick = async () => {
  try {
    const r = await ai.run(note.value);
    statusEl.textContent = r.outputJson?.summary ?? r.outputText;
  } catch (e) {
    if (e.code === "access_denied") statusEl.textContent = "Canceled. Your note is still here.";
    else if (e.status === 429) statusEl.textContent = e.retryAfterSeconds
      ? "Shared capacity is busy. Try again in " + e.retryAfterSeconds + " seconds."
      : "Shared capacity is busy. Try again later.";
    else statusEl.textContent = "Could not complete the summary. Your note is still here.";
  }
};
```

## Handle capacity, cancel and privacy

- Preserve the draft on dismissal. End that action without opening another login or contacting a personal provider. The web SDK reports `access_denied` for denial and closure.
- 4O2 absorbs short bursts with brief queueing and can route to another compatible model matched to the task during sustained heavy use. The browser SDK retries a brief capacity response once when it can sign a fresh DPoP proof. If a `429` remains, preserve the draft and honor `retryAfterSeconds`. Offer local processing, a later retry, or an explicit “Use my key” action if the app supports BYOK. Disclose the provider and payer, and send the user’s key only to that provider.
- Gateway inference runs in memory. End-user prompts, images, completions and IPs are absent from gateway storage and logs. OpenAI and Google Gemini requests send upstream `store: false` to turn off request-content storage in their dashboards. Payload diagnostics are disabled. Providers apply their own abuse-monitoring policies. [OpenAI controls](https://developers.openai.com/api/docs/guides/your-data) · [Gemini logging](https://ai.google.dev/gemini-api/docs/logs-datasets)
- Passkey sign-in verifies the user with their authenticator, which can be hardware-backed. Users can reuse one `4o2.org` passkey across all connected tools. Each app receives its own `sub`, so sign-in needs no email and gives apps no shared identifier for cross-app tracking. Feedback uses numeric ratings and enum reason codes. Direct users to [Connections](https://4o2.org/connections) for revocation and device pairing.
- To verify a task, preview a synthetic `sample_input` at `POST /v1/dev/apps/:appId/slots/:slotId/calibration`. Add `expected_output` to save a scrubbed fixture. Recheck with `POST .../reverify`; delete with `DELETE .../calibration`. 4O2 uses these checks to match models to the task. If a non-streaming answer is truncated or malformed, 4O2 can automatically try one backup model before returning the result.
- Check one successful action, one canceled sign-in and one quota-limited action in the host UI. Verify local-only mode makes no inference request. Check live capacity before quoting it. [Pool status](https://4o2.org/v1/pool/status) · [API guide](https://4o2.org/docs/ai-guide.md) · [Button adaptation](https://4o2.org/docs/connect.md)
