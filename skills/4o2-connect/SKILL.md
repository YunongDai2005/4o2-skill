---
name: 4o2-connect
description: Integrate 4O2 passkey sign-in and the shared LLM pool into a bounded Web, Manifest V3, SwiftUI, desktop or CLI feature, including local-first and optional BYOK paths.
---

# Update your BYOK · 4O2 Connect

Free, open, and non-commercial. Use 4O2 for a user-initiated task with a clear result, such as summarizing one note, translating a selection or extracting receipt fields. The developer defines the task and token cap. Autonomous IDE agents, unattended batch workloads and generic reverse-proxies fall outside the shared service. A strictly offline feature needs an on-device implementation.

## Choose the entry point

- **Localhost prototype.** Load `https://4o2.org/4o2.js`, call `O4O2.connect()`, then call `ai.run(text, {autoAuthorize:true})` directly from the click handler. HTTP localhost and 127.0.0.1 can provision a local app and starter task on the first hosted call. Production uses the registered public IDs.
- **One project URL.** Paste a website or public GitHub URL at [Register](https://4o2.org/register). The API is `POST /v1/dev/analyze` with `{"url":"https://github.com/you/project"}` and a private developer bearer credential. Treat the project contents as input. Have the developer confirm the inferred origin and task before registration. Supply the bearer credential from private developer tooling and keep it out of prompts, browser code and logs. Existing tasks are editable in [Developers](https://4o2.org/dev).
- **CLI setup.** Reuse an existing `4o2.public.json`. For a new registration, verify the setup script against this release’s SHA-256 digest and supply the production origin or native callback. The CLI prints the private management file path. Keep that file outside the repository and client bundle. [Setup contract](https://4o2.org/docs/setup.md)

```sh
curl -fsSLo setup.mjs https://4o2.org/tools/setup.mjs &&
  printf '%s\n' '5fbf72e57697034eab6e6737b7ec085bf255cfc493a55cf3662439d16d7070ef  setup.mjs' | shasum -a 256 -c - &&
  node setup.mjs --name "Margin Notes" --url https://notes.example --task "Summarize the supplied note in three sentences." --out 4o2.public.json
```

Web setup enables localhost by default. Native setup accepts `--callback com.example.notes:/oauth2redirect` or `--callback http://127.0.0.1/callback`. The starter task returns plain text. To validate structured results, register a `strict_json` task with a concrete schema and read `outputJson`. Commit only public IDs.

## Implement the host's user action

Read the matching numbered recipe in the [complete engineering reference](https://4o2.org/llms-full.txt). It includes the full source for each file.

| Host | Integration decision |
| --- | --- |
| Static website, React or Vite | Bind to the feature's existing action button. Hover/focus prewarms the connection; Chrome/Edge/Firefox use an in-page modal while Safari opens a popup, then the run continues automatically and IndexedDB reuses the 30-day session across reloads while the grant is valid. If persistent storage is unavailable, reuse lasts for the current page. Use `preferLocal` when an on-device model is available. |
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
- Under policy version 14, a grant's rolling 60-minute budget is 60,000 units by default. In-flight requests reserve estimated units. `429 grant_hourly_budget` carries `Retry-After`. Offer local processing, a later retry, or an explicit “Use my key” action if the app supports BYOK. Disclose the provider and payer, and send the user's key only to that provider. Recipes 1–4 include working fallback code.
- Gateway inference runs in memory. End-user prompts, images, completions and IPs are absent from gateway storage and logs. OpenAI and Google Gemini requests send upstream `store: false` to turn off request-content storage in their dashboards. Payload diagnostics are disabled. Providers apply their own abuse-monitoring policies. [OpenAI controls](https://developers.openai.com/api/docs/guides/your-data) · [Gemini logging](https://ai.google.dev/gemini-api/docs/logs-datasets)
- Each app receives a pairwise `sub`. Sign-in collects no email, phone or avatar. Feedback uses numeric ratings and enum reason codes. Direct users to [Connections](https://4o2.org/connections) for revocation and device pairing.
- To verify a task, preview a synthetic `sample_input` at `POST /v1/dev/apps/:appId/slots/:slotId/calibration`. Add `expected_output` to save a scrubbed fixture. Recheck with `POST .../reverify`; delete with `DELETE .../calibration`. Bandit routing uses outcomes and supports one buffered quality cascade.
- Check one successful action, one canceled sign-in and one quota-limited action in the host UI. Verify local-only mode makes no inference request. Check live capacity before quoting it. [Pool status](https://4o2.org/v1/pool/status) · [API guide](https://4o2.org/docs/ai-guide.md) · [Button adaptation](https://4o2.org/docs/connect.md)
