# Skip the API-key prompt · 4O2

4O2 maintains a shared public AI pool that apps can use directly. Public projects and live or physical art installations are welcome. Use the pool for bounded tasks tied to a specific interaction, such as a button press, a game turn, or an installation event. Unattended bulk processing and autonomous coding loops fall outside that scope. Capacity is limited and varies. See [live pool capacity](https://4o2.org/pool).

4O2 charges no fees or revenue share. Tips, ordinary ads, and one-time paid games and tools are welcome. Keep 4O2 capacity out of per-call charges, paid AI subscription tiers, and API resale.

This repository contains the public **4o2-connect** agent skill and runnable examples. **4O2 requires no human account** — AI coding agents can install the skill (`npx --yes skills add YunongDai2005/4o2-skill`) and provision a task + credential autonomously in one command (`npx --yes create-4o2@latest --task "..."`) or one HTTP request (`POST https://4o2.org/v1/dev/quickstart`). [Play live works](https://4o2.org/explore)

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

Tasks created without a project URL can run silently from any origin, including `file://`, mods, and scripts. Adding a public project URL gives the project access to more of the shared pool and enables cross-device passkey saves (`ai.keep()`). [Direct HTTP setup and editable task instructions](https://4o2.org/docs/setup.md).

Light tasks run silently on the first click. Offer Passkey verification when a person explicitly chooses a heavier task that requires it or wants to save across devices. The web form and HTTP setup work without the optional CLI. Creating a task does not require submitting a draft.

## Pick your platform

| Platform | What the complete recipe includes |
| --- | --- |
| Any server, Roblox, Minecraft, bot, Shortcuts, n8n, or hardware | Run `npx --yes create-4o2@latest --where server --task "..."` (or `POST https://4o2.org/v1/dev/quickstart` with `{"task":"...","where":"server"}`) to create a task and mint a scoped Run Key (`4o2_run_...`) in one step. Call plain `POST https://4o2.org/v1/run` (5 lines of Roblox Luau, Node `fetch`, Python, or `curl`) or point any OpenAI SDK at `https://4o2.org/v1` with `model: "<taskId>"`. |
| Static web / React / Vite | Single-ID silent connection (`O4O2.connect("your-task-id")`), hover prewarm, 24h DPoP silent device grants, optional `ai.keep()` passkey cross-device saves, optional `AI supported by 4O2` credit, and `preferLocal`. |
| HTML5 games / Godot Web / Unity WebGL | A single-file NPC game and browser bridges for player-initiated dialogue. Start with one task ID. Add your itch.io project URL when you need Passkey or broader pool access. |
| Chrome extension / Manifest V3 | Packaged SDK, extension CSP, and direct in-panel `chrome-extension://<id>` passkey sign-in (`launchWebAuthFlow` fallback). |
| iOS / macOS SwiftUI | `ASWebAuthenticationSession`, CryptoKit P-256, PKCE S256, a device-bound token and a signed request. |
| Tauri / Electron / bounded CLI | System browser, ephemeral loopback listener, callback state, timeout and cleanup. |

[Four complete integration recipes](https://4o2.org/llms-full.txt) · [Focused machine-readable index](https://4o2.org/llms.txt) · [Markdown copy](https://4o2.org/llms.md)

## Trust & Limits at a Glance

- **Project.** 4O2 is an independent, non-commercial project. Reach the project at [contact@4o2.org](mailto:contact@4o2.org).
- **Funding.** The project and invited supporters contribute API allowances. 4O2 does not sell calls or trade user data for compute. [Live pool capacity](https://4o2.org/pool)
- **Privacy.** 4O2 keeps no inference prompts, images, outputs, or raw IP addresses. The selected model provider receives the inputs and applies its own terms. Users can opt into cross-device saves or share a nickname or locale. [Privacy](https://4o2.org/privacy)
- **Limits.** URL-free tasks use the limited no-per-call-cost pool. By default it is exempt from app-level minute and day thresholds, with up to 32 concurrent runs per device grant and separate upstream limits. New apps on enforced routes start at 60 requests per rolling minute and 250,000 usage units per UTC day. On `429`, use a local fallback or wait for `Retry-After` when supplied. [Gateway limits](https://4o2.org/docs/ai-guide.md#bursts-and-capacity)

## Install the agent skill

```sh
npx --yes skills add YunongDai2005/4o2-skill
```

[Skill instructions](skills/4o2-connect/SKILL.md) · [API guide](https://4o2.org/docs/ai-guide.md) · [Button guidelines](https://4o2.org/docs/connect.md) · [Button adaptation roadmap](skills/4o2-connect/references/button-adaptation-roadmap.md)

## Runnable examples

| File | Exercise |
| --- | --- |
| [Silent quickstart](examples/00-five-line-quickstart.html) | Run with one task ID or use localhost auto-setup. Compare a hosted summary with a device-only preview. |
| [Tide × Origami](examples/openprocessing-tide-origami/) | Paste a p5.js sketch into OpenProcessing. Preset choices drive a drawing with a local fallback. |
| [Local hook](examples/01-single-html-local-hook.html) | Count words on the device using `preferLocal`. |
| [Manual PKCE and DPoP](examples/02-passkey-pkce-dpop.html) | Register the exact callback URL displayed in the page. Inspect one redirect, signed inference and numeric feedback submission. This low-level example keeps the grant in memory for one page visit. |
| [Node API and MCP](examples/03-node-api-and-mcp.mjs) | Run `node examples/03-node-api-and-mcp.mjs` with Node 22+. A private `O4O2_OWNER_TOKEN` enables the optional owner-only MCP call. |
| [HTML5 interrogation game](examples/05-web-game-interrogation.html) | Play up to four turns with a local mock or a hosted NPC. Use the [task schema](examples/game-engines/README.md#interrogation-task) when publishing. |
| [Godot 4 Web and Unity WebGL](examples/game-engines/README.md) | Copy a browser bridge and follow the itch.io setup steps. |
| [Single-file GitHub Pages template](https://github.com/YunongDai2005/single-file-ai-html) | Click **Use this template** to publish one `index.html` AI tool on GitHub Pages with no backend. |

[MIT license](LICENSE)
