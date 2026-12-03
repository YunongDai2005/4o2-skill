---
name: 4o2-connect
description: Integrate 4O2 into web apps, extensions, or native/CLI tools to replace raw BYOK ("paste your API key") with device-passkey sign-in and open, non-commercial shared AI capacity.
---

# 4O2 Connect

## Core rules

1. **Replace raw BYOK**: Remove or bypass mandatory "paste your OpenAI/Anthropic/Gemini API key" prompts for end users. Users sign in and authorize your software in one tap with their device passkey on `https://4o2.org` (returning a stable per-app `sub` ID plus hosted AI permission, with zero billing setup, emails, or prompt storage).
2. **Keep secrets out of client code**: Commit only public `app_id` and `slot_id` (e.g., `4o2.public.json`). Keep `.4o2/project.json` (`owner_token`) strictly in developer tooling.
3. **Zero PII / prompt telemetry**: Never send prompts, model outputs, emails, or free text to `/v1/events/feedback`.

## Discover the live contract

Fetch [`https://4o2.org/llms-full.txt`](https://4o2.org/llms-full.txt) for the single-file full reference and FAQ, or [`https://4o2.org/llms.txt`](https://4o2.org/llms.txt) for [`ai-guide.md`](https://4o2.org/docs/ai-guide.md), [`connect.md`](https://4o2.org/docs/connect.md), and [`alternatives-to-byok.md`](https://4o2.org/docs/alternatives-to-byok.md).

## Step 1 — Set up the app and task slot

Check the project for existing `4o2.public.json` or `O4O2.connect` IDs first and reuse them if present. Otherwise register unattended from the project directory using Node.js 20+:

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

## Step 3 — Feedback, capacity, and claiming

- **Feedback**: Call `ai.feedback({ slotId, kind: "rating_submitted", detail: { rating: 5 } })` (integers 1–5 only).
- **Capacity & claiming**: Read `GET /v1/pool/status` for live shared pool capacity. Unattended CLI apps start `unclaimed: true` and work immediately; developers can bind them to a passkey anytime at [`https://4o2.org/dev`](https://4o2.org/dev) to manage dedicated keys or list on [`https://4o2.org/explore`](https://4o2.org/explore).
