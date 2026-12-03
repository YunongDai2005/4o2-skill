---
name: 4o2-connect
description: Add a lightweight AI feature to an independent app with the shared 4O2 API. Use for registering task slots, calling hosted inference from the browser, and handling user consent without asking for provider API keys.
---

# 4O2 Connect

## Core rule

Never ask end users to paste raw AI provider API keys. Users sign in and authorize your software with their device passkey on `https://4o2.org` (returning a stable per-app `sub` account identifier plus optional AI compute scope). Keep any CLI `owner_token` strictly in developer tooling.

## Discover the live contract

Fetch [`https://4o2.org/llms-full.txt`](https://4o2.org/llms-full.txt) for the single-file full reference, or [`https://4o2.org/llms.txt`](https://4o2.org/llms.txt) for the index of [`ai-guide.md`](https://4o2.org/docs/ai-guide.md), [`connect.md`](https://4o2.org/docs/connect.md), and [`alternatives-to-byok.md`](https://4o2.org/docs/alternatives-to-byok.md).

## Set up the app and first task

Read the project manifest for its name and website or native callback. Look for `4o2.public.json` and existing integration code before registering. If public app and slot IDs already exist, use them and skip registration. For setup or management, reuse the private project file when available. Ask only for missing details. Run these commands from the project directory using Node.js 20 or later.

```sh
curl -fsSLo setup.mjs https://4o2.org/tools/setup.mjs
node setup.mjs --name "Margin Notes" --url https://notes.example --task "Summarize the reader’s note in the requested length." --out 4o2.public.json
```

For a mobile, desktop or CLI client, replace `--url` with `--callback` and the return address the app handles. Keep `4o2.public.json` with the app. It contains its server, public app ID and task slot ID. Inspect `checkup` for current capacity. To resume after interruption, repeat the command with the original private file. On another machine, pass its path with `--state`. Keep the private file outside the repository and the conversation. See the [setup and handoff contract](https://4o2.org/docs/setup.md) and the [native integration guide](https://4o2.org/docs#native-apps).

## Step 2 — Run a task from a user action

Load [`https://4o2.org/4o2.js`](https://4o2.org/4o2.js) (or ES module [`https://4o2.org/4o2.mjs`](https://4o2.org/4o2.mjs)). The SDK manages PKCE `S256`, ES256 DPoP signing, popup/modal consent, token exchange, and session reuse automatically:

```html
<button id="summarize">Summarize note</button>
<textarea id="note" aria-label="Your note"></textarea>
<p id="summary" role="status"></p>
<script src="https://4o2.org/4o2.js"></script>
<script>
  const ai = O4O2.connect({ appId: "YOUR_APP_ID" });
  document.querySelector("#summarize").onclick = async () => {
    const note = document.querySelector("#note").value;
    const task = "Summarize this note: " + note;
    const result = await ai.run("YOUR_SLOT_ID", task, { autoAuthorize: true });
    document.querySelector("#summary").textContent = result.outputJson?.summary ?? result.outputText;
  };
</script>
```

- **Sign-in only (`scope: "openid"`)**: Pass `scope: "openid"` to `renderButton` or `authorize({ scope: "openid" })` when you only need a stable per-app user account ID (`sub`) without AI invocation permissions.
- **Imperative flow**: Call `await app.authorize()` from a user click handler, inspect `app.getSession()`, or call `app.signOut()`.
- **User account & multi-device management**: Users link devices via 8-character pairing codes and manage or disconnect authorized apps at [`https://4o2.org/connections`](https://4o2.org/connections).
- **Local-first fallback (`preferLocal`)**: Pass `preferLocal: (slot, input) => ...` to `app.run(...)`; returning `undefined` falls through to hosted `/v1/run`.

## Step 3 — Feedback, capacity, and diagnostics

- **Feedback**: Call `app.feedback({ slotId, kind: "rating_submitted", detail: { rating: 5 } })` (integers 1–5; never send prompts, emails, or free text).
- **Capacity & dedicated supply**: Read `GET /v1/pool/status` or `POST /v1/estimate`. Bind project-isolated supply via `POST /v1/dev/apps/:appId/dedicated-pool`.
