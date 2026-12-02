# 4O2 Connect Skill

Connect small HTML tools, browser extensions, and scripts to [4O2](https://4o2.org). For hosted inference, users authorize the app with a Passkey on 4O2. They never need to paste an AI provider API key.

## Install the skill

```sh
npx skills add YunongDai2005/4o2-skill
```

With Node.js and npm available, `npx` runs the skill CLI directly without a global installation.

## Integration guides

- Machine-readable agent entrypoints are [llms.md](https://4o2.org/llms.md) and [llms.txt](https://4o2.org/llms.txt). Use `llms.txt` if `llms.md` is unavailable.
- Read the [full integration guide](https://4o2.org/docs/ai-guide.md) and the [4O2 Connect skill](skills/4o2-connect/SKILL.md).

## Runnable examples

| Example | How to run |
| --- | --- |
| [Single HTML file with a local hook](examples/01-single-html-local-hook.html) | Open the file in a browser with network access to load the SDK. The sample runs locally. |
| [Passkey, PKCE, and DPoP](examples/02-passkey-pkce-dpop.html) | From the repo root, run `python3 -m http.server 8000 --bind localhost`. Open `http://localhost:8000/examples/02-passkey-pkce-dpop.html`, register that origin and exact callback URL, then enter the returned app and slot IDs. |
| [Node API and MCP](examples/03-node-api-and-mcp.mjs) | Run `node examples/03-node-api-and-mcp.mjs` with Node.js 22 or newer. Set `O4O2_OWNER_TOKEN` in the process environment to also list your apps over MCP. |

## Privacy

4O2 stores zero prompts, zero images, zero responses, and zero account PII such as emails, phone numbers, or passwords. Each app receives its own pairwise user ID (`sub`). Inference payloads are forwarded over encrypted connections to upstream AI APIs. Keep secrets and sensitive personal data out of inference requests.

## Sign-in button roadmap

The planned **Continue with 4O2** bar will adapt to the host app's sign-in controls and visual style. See the [button adaptation roadmap](skills/4o2-connect/references/button-adaptation-roadmap.md).

## License

[MIT](LICENSE)
