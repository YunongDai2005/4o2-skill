# 4O2

4O2 is an open, non-commercial gateway connecting independent developers and users, offering an unburdened path to shipping AI features. It replaces raw BYOK ("paste your API key") with device-based passwordless sign-in and a free shared base quota for lightweight AI compute.

This is the public developer and Agent Skill repository for [4O2](https://4o2.org).

## 5-Line Quickstart

Register your app and task slot in your browser with a Passkey at [`https://4o2.org/dev`](https://4o2.org/dev) (or via `POST /v1/dev/apps` — set `"allow_localhost": true` so one `app_id` works on both localhost and production, and omit any `/callback` route when using the centered popup SDK), then add `4o2.js` to your page. The SDK automatically handles PKCE `S256`, ES256 DPoP signing, popup/modal consent, and token exchange:

```html
<div id="o4o2-btn"></div>
<script src="https://4o2.org/4o2.js"></script>
<script>
  const ai = O4O2.connect({ appId: "YOUR_APP_ID" });
  ai.renderButton("#o4o2-btn", {
    onAuthorize: async () => {
      const result = await ai.run("YOUR_SLOT_ID", "Summarize this sample.");
      console.log(result.outputJson ?? result.outputText);
    },
  });
</script>
```

## What 4O2 provides

- **Device-based passwordless sign-in**: Users authenticate with a device Passkey (Face ID, Touch ID, or device unlock) with no email, phone number, or password required upfront, and can link multiple devices under one account via cross-device QR or single-use pairing codes at [`https://4o2.org/connections`](https://4o2.org/connections) (account linking only, with no personal profile sync).
- **Shared base quota for lightweight AI compute**: Independent software can call hosted lightweight AI capabilities without building a custom auth or proxy backend from day one.
- **Browser SDK and Agent Skill**: Drop in [`4o2.js`](https://4o2.org/4o2.js) / [`4o2.mjs`](https://4o2.org/4o2.mjs), or install this skill so coding agents can integrate 4O2 directly.

## Install the skill

```sh
npx skills add YunongDai2005/4o2-skill
```

With Node.js and npm available, `npx` runs the skill CLI directly without a global installation.

## Integration guides and live demo

- Machine-readable agent entrypoints: [llms.md](https://4o2.org/llms.md) and [llms.txt](https://4o2.org/llms.txt) (use `llms.txt` if `llms.md` is unavailable).
- Alternatives comparison: [Alternatives to raw BYOK](https://4o2.org/docs/alternatives-to-byok.md).
- Full integration guide: [ai-guide.md](https://4o2.org/docs/ai-guide.md), [connect.md](https://4o2.org/docs/connect.md), and [4o2-connect SKILL.md](skills/4o2-connect/SKILL.md).
- Live cross-domain example: [4o2.yulid.org](https://4o2.yulid.org) (a static, backend-free page using Passkey sign-in, PKCE + DPoP, and hosted inference).

## Runnable examples

| Example | How to run |
| --- | --- |
| [5-line managed quickstart](examples/00-five-line-quickstart.html) | Serve over `http://localhost:8000` (or HTTPS), register `<origin>/callback`, and enter your `appId` and `slotId` (includes a local preview button). |
| [Single HTML file with a local hook](examples/01-single-html-local-hook.html) | Open the file in a browser with network access to load the SDK. The sample runs locally. |
| [Passkey, PKCE, and DPoP (manual flow)](examples/02-passkey-pkce-dpop.html) | From the repo root, run `python3 -m http.server 8000 --bind localhost`. Open `http://localhost:8000/examples/02-passkey-pkce-dpop.html`, register that origin and exact callback URL, then enter the returned app and slot IDs. |
| [Node API and MCP](examples/03-node-api-and-mcp.mjs) | Run `node examples/03-node-api-and-mcp.mjs` with Node.js 22 or newer. Set `O4O2_OWNER_TOKEN` in the process environment to also list your apps over MCP. |

## Scope and privacy

- **Designed for lightweight compute**: 4O2 focuses on lightweight AI tasks inside independent software, not heavy subscription-grade chat or bulk workloads.
- **Privacy by default**: 4O2 does not ask users for emails, phone numbers, or passwords during sign-in, retains no inference prompts, images, or model responses, and assigns each app an isolated pairwise subject identifier (`sub`). Inference payloads are forwarded over HTTPS to upstream AI providers under their respective policies — keep secrets and sensitive personal data out of inference requests.

## Sign-in button roadmap

See the [Connect & button guidelines](https://4o2.org/docs/connect.md) and [button adaptation roadmap](skills/4o2-connect/references/button-adaptation-roadmap.md).

## License

[MIT](LICENSE)
