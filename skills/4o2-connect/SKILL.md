---
name: 4o2-connect
description: Integrate 4O2 into web apps, extensions, or native/CLI tools to replace raw BYOK ("paste your API key") with device-passkey sign-in and open, non-commercial shared AI capacity.
---

# 4O2 Connect

## Core rules

4O2 is built for user-triggered, bounded AI features in independent web apps, browser extensions, and native or CLI tools. Autonomous IDE coding loops, bulk offline batch jobs, and generic API reverse proxies are outside the service scope.

1. **Replace raw BYOK**: Remove or bypass mandatory "paste your OpenAI/Anthropic/Gemini API key" prompts for end users. Users sign in and authorize your software in one tap with their device passkey on `https://4o2.org` (returning a stable per-app `sub` ID plus hosted AI permission, with zero billing setup, emails, or prompt storage).
2. **Keep secrets out of client code**: Commit only public `app_id` and `slot_id` (e.g., `4o2.public.json`). Keep `.4o2/project.json` (`owner_token`) strictly in developer tooling.
3. **Zero PII / prompt telemetry**: Never send prompts, model outputs, emails, or free text to `/v1/events/feedback`.

## Discover the live contract

Fetch [`https://4o2.org/llms-full.txt`](https://4o2.org/llms-full.txt) for the single-file full reference and FAQ, or [`https://4o2.org/llms.txt`](https://4o2.org/llms.txt) for [`ai-guide.md`](https://4o2.org/docs/ai-guide.md), [`connect.md`](https://4o2.org/docs/connect.md), and [`alternatives-to-byok.md`](https://4o2.org/docs/alternatives-to-byok.md).

## Step 1 — Set up the app and task slot

Check for existing `4o2.public.json` or `O4O2.connect` IDs and reuse them when present.

1. **Zero-ID localhost quickstart.** Load `https://4o2.org/4o2.js` on `http://localhost:<port>` or `http://127.0.0.1:<port>`. The SDK provisions and caches a local development app and task on the first hosted call, with no prior registration. Run from a user click handler.

   ```js
   const ai = O4O2.connect();
   await ai.run("Summarize: " + text, { autoAuthorize: true });
   ```

   In production, pass `{ appId }` to `O4O2.connect` and call `ai.run(slotId, input, { autoAuthorize: true })`.
2. **One-box URL or GitHub setup.** Paste a project URL at [Register](https://4o2.org/register), or send `POST /v1/dev/analyze` with `{ "url": "https://github.com/you/app" }`. 4O2 infers project metadata and a task prompt, and enables `allow_localhost: true`. Review the inferred task before using it in production.
3. **Unattended CLI setup.** Run this from the project directory. With flags omitted, the CLI uses project defaults such as the name and HTTPS homepage in `package.json` when available. Web apps get `allow_localhost: true` by default.

   ```sh
   curl -fsSLo setup.mjs https://4o2.org/tools/setup.mjs && node setup.mjs --out 4o2.public.json
   ```

   Commit the public IDs. Keep the owner token in private developer tooling.

Use Node.js 20 or later for CLI setup. Supply explicit values when you need to override the defaults.

```sh
curl -fsSLo setup.mjs https://4o2.org/tools/setup.mjs
node setup.mjs --name "Margin Notes" --url https://notes.example --task "Summarize the reader's note concisely." --out 4o2.public.json
```

- `setup.mjs` sets `allow_localhost: true` automatically on web apps, so the returned `app_id` works on both `http://localhost:<port>` / `http://127.0.0.1:<port>` and your production HTTPS origin.
- For native or CLI apps, pass `--callback com.example.notes:/oauth2redirect` or `--callback http://127.0.0.1/callback` instead of `--url`.
- Note on output format: `setup.mjs` creates a `strict_json` slot (`result.outputJson`, e.g., `{ summary }`). If the app expects free-form plain text or Markdown (`result.outputText`), update or create a slot via `POST /v1/dev/apps/:appId/slots` (using `owner_token` from `.4o2/project.json`) with `"modality": "light_vision"` and no `output_schema_json`.

## Step 2 — Call 4O2 from a user action

Load [`https://4o2.org/4o2.js`](https://4o2.org/4o2.js) (`window.O4O2`) or import `{ connect } from "https://4o2.org/4o2.mjs"` (works directly in Vite/React/Vue/vanilla JS with zero npm dependencies). The SDK handles PKCE `S256`, ES256 DPoP signing, centered popup consent (no `/callback` route needed), token exchange, and session reuse automatically:

```html
<button id="summarize">Summarize note</button>
<textarea id="note" aria-label="Your note"></textarea>
<p id="summary" role="status"></p>
<script src="https://4o2.org/4o2.js"></script>
<script>
  const ai = O4O2.connect({ appId: "YOUR_APP_ID" });
  document.querySelector("#summarize").onclick = async () => {
    const note = document.querySelector("#note").value;
    const result = await ai.run("YOUR_SLOT_ID", "Summarize this note: " + note, { autoAuthorize: true });
    document.querySelector("#summary").textContent = result.outputJson?.summary ?? result.outputText;
  };
</script>
```

- **Sign-in only (`scope: "openid"`)**: Pass `scope: "openid"` to `renderButton` or `authorize({ scope: "openid" })` when you only need a stable per-app `sub` ID without AI compute.
- **Session & account links**: Inspect `ai.getSession()`, clear via `ai.signOut()`, and link `https://4o2.org/connections` where users link devices or disconnect apps.
- **Local-first fallback (`preferLocal`)**: Pass `preferLocal: (slot, input) => ...` to `ai.run(...)`; returning `undefined` falls through to hosted `/v1/run`.

## Step 3 — Verify the task

Use the app owner credential for `POST /v1/dev/apps/:appId/slots/:slotId/calibration`.

- Send `{ sample_input }` to preview output from a live pool model without saving the sample.
- Send `{ sample_input, expected_output, pause_on_fail? }` to save a developer-supplied test sample and probe a Pareto-filtered candidate set across the three-provider pool. 4O2 scrubs patterns such as `sk-...` and `AIza...` and prefers the most cost-effective passing model at the slot's quality threshold. Remove the sample with `DELETE /v1/dev/apps/:appId/slots/:slotId/calibration`.
- Online bandit routing learns from outcomes. An invalid buffered output can trigger one post-generation cascade to a backup model. Recheck the saved sample with `POST /v1/dev/apps/:appId/slots/:slotId/reverify`. Runtime anomalies or low user ratings can also trigger re-verification, with actionable one-line conclusions in the [developer feedback view](https://4o2.org/feedback).

## Step 4 — Feedback, capacity, and claiming

New apps get 60 requests per minute and 250,000 tokens per day. Standard apps get 180 requests per minute and 1.5 million tokens per day. Each grant supports up to 32 concurrent calls. The gateway estimates tokens from the input and output budget. A rolling five-minute circuit breaker caps public burst drain at 25% of an account's five-hour budget. The SDK opens authorization synchronously from a click to support a one-tap passkey flow in Safari and mobile browsers.

- **Feedback**: Call `ai.feedback({ slotId, kind: "rating_submitted", detail: { rating: 5 } })` (integers 1–5 only).
- **Capacity & claiming**: Read `GET /v1/pool/status` for live shared pool capacity. Unattended CLI apps start `unclaimed: true` and work immediately; developers can bind them to a passkey anytime at [`https://4o2.org/dev`](https://4o2.org/dev) to manage dedicated keys or list on [`https://4o2.org/explore`](https://4o2.org/explore).

## Gateway retention and upstream dashboard privacy

4O2 does not persist end-user prompts, completions, or IP addresses in its gateway records. Runtime diagnostics use metadata, and payload inspection is disabled. Any future diagnostic payload inspection would require explicit user opt-in.

4O2 sends `store: false` by default to OpenAI Chat Completions and Gemini Generate Content. Pool operators should also disable dashboard payload logging wherever the provider exposes that setting, so supply-key holders cannot browse end-user prompts or completions through those logs. Providers apply their own separate retention policies, including abuse monitoring. [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data) · [Gemini API logging](https://ai.google.dev/gemini-api/docs/logs-datasets)
