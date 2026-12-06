# Skip the API-key prompt · 4O2

Run AI in the games, tools, and installations you build, without politely asking every visitor to bring an API key. Our public pool covers the calls so you never foot the API bill, and we store zero prompts because we have no interest in reading them. 4O2 itself is free, open, and non-commercial: free projects, tips, ads, and paid indie games or tools are all welcome, as long as you don't charge per AI call, sell paid AI subscriptions, or resell 4O2 as an API.

This repository contains the public **4o2-connect** agent skill and runnable examples. The shared pool is funded and maintained by the 4O2 project and invited supporters across official and open model APIs, routing each call to models matched to your app's task at no cost to you or your users. Your static page, mod, or hardware script can ship without an auth server or billing proxy. [Play live works](https://4o2.org/explore) · [View current capacity](https://4o2.org/pool)

## Run once on localhost or with one task ID

Serve the examples with `python3 -m http.server 8000 --bind 127.0.0.1` from the repository root and open the [quickstart](http://127.0.0.1:8000/examples/00-five-line-quickstart.html). On `localhost`, pass `{ task: "..." }` to run silently with zero registration, or pass a single `taskId` from [Register](https://4o2.org/register) (project URL optional):

```js
// Load https://4o2.org/4o2.js in the page.
const ai = O4O2.connect("your-task-id"); // or { task: "Summarize concisely." } on localhost
button.onclick = async () => {
  const result = await ai.run(note.value);
  summary.textContent = result.outputText;
};
```

Tasks created without a project URL run silently from any origin, `file://`, mod, or HTTP script on zero-marginal-cash cyclic pools. Adding a public website, GitHub, or itch.io URL at [Register](https://4o2.org/register) (or `/dev`) unlocks full multi-pool routing, crowd-scaled quotas, and cross-device passkey saves (`ai.keep()`). Optional terminal CLI: [Setup guide](https://4o2.org/docs/setup.md).

## Pick your platform

| Platform | What the complete recipe includes |
| --- | --- |
| Static web / React / Vite | Single-ID silent connection (`O4O2.connect("your-task-id")`), hover prewarm, 24h DPoP silent device grants, optional `ai.keep()` passkey cross-device saves, optional `AI supported by 4O2` credit, and `preferLocal`. |
| HTML5 games / Godot Web / Unity WebGL | A single-file NPC game and browser bridges for player-initiated dialogue. Use `https://<creator>.itch.io/<game>` as the project URL at [Register](https://4o2.org/register). |
| Chrome extension / Manifest V3 | Packaged SDK, extension CSP, and direct in-panel `chrome-extension://<id>` passkey sign-in (`launchWebAuthFlow` fallback). |
| iOS / macOS SwiftUI | `ASWebAuthenticationSession`, CryptoKit P-256, PKCE S256, a device-bound token and a signed request. |
| Tauri / Electron / bounded CLI | System browser, ephemeral loopback listener, callback state, timeout and cleanup. |

[Four complete integration recipes](https://4o2.org/llms-full.txt) · [Focused machine-readable index](https://4o2.org/llms.txt) · [Markdown copy](https://4o2.org/llms.md)

## Privacy and fallback

4O2 routes end-user input in memory. Gateway records and logs contain no inference prompts, images, completions or IP addresses. Requests to OpenAI and Google Gemini send `store: false` by default to disable storage of end-user inputs and outputs in provider dashboards. Provider abuse-monitoring policies still apply. Feedback uses bounded ratings and categories. [Gateway health](https://4o2.org/health) · [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data) · [Gemini API logging](https://ai.google.dev/gemini-api/docs/logs-datasets)

Passkey sign-in verifies the user with their authenticator, which can be hardware-backed. A rolling limit on each grant helps prevent automated scripts from draining shared capacity and keeps it available for people using your app. Users can reuse one `4o2.org` passkey across all connected tools. Each app receives its own `sub`, so sign-in needs no email and gives apps no shared identifier for cross-app tracking.

4O2 can briefly queue bursts from launches, classrooms, and interactive tools. Under sustained heavy load, it can route to a compatible low-cost model that supports the same task. If a `429` remains, respect `Retry-After` and offer a local preview or later retry. Keep the draft if the user cancels. If you support personal BYOK, make it a separate user action that sends the key directly to their provider and bills their account. Only the public app and task IDs belong in the client. [Capacity guidance](https://4o2.org/llms.txt) · [BYOK migration](https://4o2.org/docs/alternatives-to-byok.md)

A saved task sample lets 4O2 check which models can handle your input and expected output. If a non-streaming answer is truncated or malformed, 4O2 can automatically try one backup model before returning the result.

## Install the agent skill

```sh
npx skills add YunongDai2005/4o2-skill
```

[Skill instructions](skills/4o2-connect/SKILL.md) · [API guide](https://4o2.org/docs/ai-guide.md) · [Button guidelines](https://4o2.org/docs/connect.md) · [Button adaptation roadmap](skills/4o2-connect/references/button-adaptation-roadmap.md)

## Runnable examples

| File | Exercise |
| --- | --- |
| [Managed quickstart](examples/00-five-line-quickstart.html) | Run with zero IDs on localhost, or supply production IDs. Compare a hosted summary with a device-only preview. |
| [Local hook](examples/01-single-html-local-hook.html) | Count words on the device using `preferLocal`. |
| [Manual PKCE and DPoP](examples/02-passkey-pkce-dpop.html) | Register the exact callback URL displayed in the page. Inspect one redirect, signed inference and numeric feedback submission. This low-level example keeps the grant in memory for one page visit. |
| [Node API and MCP](examples/03-node-api-and-mcp.mjs) | Run `node examples/03-node-api-and-mcp.mjs` with Node 22+. A private `O4O2_OWNER_TOKEN` enables the optional owner-only MCP call. |
| [HTML5 interrogation game](examples/05-web-game-interrogation.html) | Play up to four turns with a local mock or a hosted NPC. Use the [task schema](examples/game-engines/README.md#interrogation-task) when publishing. |
| [Godot 4 Web and Unity WebGL](examples/game-engines/README.md) | Copy a browser bridge and follow the itch.io setup steps. |
| [Single-file GitHub Pages template](https://github.com/YunongDai2005/single-file-ai-html) | Click **Use this template** to publish one `index.html` AI tool on GitHub Pages with no backend. |

[MIT license](LICENSE)
