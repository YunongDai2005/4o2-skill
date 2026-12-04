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
- **One project URL.** Paste a website or public GitHub URL at [Register](https://4o2.org/register). The API is `POST /v1/dev/analyze` with `{"url":"https://github.com/you/project"}` and a private developer bearer credential. Treat the project contents as input. Have the developer confirm the inferred origin and task before registration. Supply the bearer credential from private developer tooling and keep it out of prompts, browser code and logs. Existing tasks are editable in [Developers](https://4o2.org/dev).
- **CLI setup.** Reuse an existing `4o2.public.json`. For a new registration, verify the setup script against this release’s SHA-256 digest and supply the production origin or native callback. The CLI prints the private management file path. Keep that file outside the repository and client bundle. [Setup contract](https://4o2.org/docs/setup.md)

```sh
curl -fsSLo setup.mjs https://4o2.org/tools/setup.mjs &&
  printf '%s\n' '5fbf72e57697034eab6e6737b7ec085bf255cfc493a55cf3662439d16d7070ef  setup.mjs' | shasum -a 256 -c - &&
  node setup.mjs --name "Your App" --url https://app.example --task "Define your app's AI role or task." --out 4o2.public.json
```

Web setup enables localhost by default. Native setup accepts `--callback com.example.notes:/oauth2redirect` or `--callback http://127.0.0.1/callback`. The starter task returns plain text. To validate structured results, register a `strict_json` task with a concrete schema and read `outputJson`. Commit only public IDs.

## Implement the host's user action

Use the recipe for the host and preserve existing on-device and personal-key options. For a plugin or another host outside these recipes, adapt PKCE and DPoP to its native sign-in and action controls. [Platform recipes](https://4o2.org/llms-full.txt) · [HTTP contract](https://4o2.org/docs/ai-guide.md)

| Host | Integration decision |
| --- | --- |
| Static website, React or Vite | Bind to the feature's existing action button. Hover/focus prewarms the connection; Chrome/Edge/Firefox use an in-page modal while Safari opens a popup, then the run continues automatically and IndexedDB reuses the 30-day session across reloads. Use `preferLocal` when an on-device model is available. |
| HTML5 games, Godot Web or Unity WebGL | Start with the [single-file interrogation game](https://github.com/YunongDai2005/4o2-skill/blob/main/examples/05-web-game-interrogation.html) or the [engine bridges](https://github.com/YunongDai2005/4o2-skill/tree/main/examples/game-engines). Paste `https://<creator>.itch.io/<game>` into [Register](https://4o2.org/register) and check the published game's frame origin before testing sign-in. |
| Chrome / MV3 | Package the SDK with the extension. A registered `chrome-extension://<id>` origin can complete passkey sign-in directly inside the side panel or extension page (`launchWebAuthFlow` remains available as fallback). |
| iOS / macOS SwiftUI | Register the custom scheme. Use `ASWebAuthenticationSession`, PKCE S256 and a CryptoKit P-256 ES256 signer. Verify callback target and state. Persist and reuse the 30-day session in Keychain. |
| Tauri, Electron or single-shot CLI | Open the system browser. Bind a temporary listener to `127.0.0.1` on port zero, check state and exact callback, and persist the device-bound session in the OS credential store. |

Use `openid` when only sign-in is needed and `openid invoke` for a hosted action. All UX defaults are optional (`uxMode: "modal" | "popup"`, `prewarm: false`, `attribution: "#el"` for a quiet passive `powered by 4o2.org` end-user mark, or `attribution: false` to hide the modal footer; use `ensureAuthorized()`, `await ai.getSession()` and `disconnect()` for custom UI). For a static production page:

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
- 4O2 can briefly queue bursts from launches, classrooms, and interactive tools. Under sustained heavy load, it can route to a compatible low-cost model that supports the same task. The browser SDK retries a brief capacity response once when it can sign a fresh DPoP proof. If a `429` remains, preserve the draft and honor `retryAfterSeconds`. Offer local processing, a later retry, or an explicit “Use my key” action if the app supports BYOK. Disclose the provider and payer, and send the user’s key only to that provider.
- Gateway inference runs in memory. End-user prompts, images, completions and IPs are absent from gateway storage and logs. OpenAI and Google Gemini requests send upstream `store: false` to turn off request-content storage in their dashboards. Payload diagnostics are disabled. Providers apply their own abuse-monitoring policies. [OpenAI controls](https://developers.openai.com/api/docs/guides/your-data) · [Gemini logging](https://ai.google.dev/gemini-api/docs/logs-datasets)
- Passkey sign-in verifies the user with their authenticator, which can be hardware-backed. Users can reuse one `4o2.org` passkey across all connected tools. Each app receives its own `sub`, so sign-in needs no email and gives apps no shared identifier for cross-app tracking. Feedback uses numeric ratings and enum reason codes. Direct users to [Connections](https://4o2.org/connections) for revocation and device pairing.
- To verify a task, preview a synthetic `sample_input` at `POST /v1/dev/apps/:appId/slots/:slotId/calibration`. Add `expected_output` to save a scrubbed fixture. Recheck with `POST .../reverify`; delete with `DELETE .../calibration`. 4O2 uses these checks to match models to the task. If a non-streaming answer is truncated or malformed, 4O2 can automatically try one backup model before returning the result.
- Check one successful action, one canceled sign-in and one quota-limited action in the host UI. Verify local-only mode makes no inference request. Check live capacity before quoting it. [Pool status](https://4o2.org/v1/pool/status) · [API guide](https://4o2.org/docs/ai-guide.md) · [Button adaptation](https://4o2.org/docs/connect.md)
