# Self-host two text tasks

Copy this folder with its [MIT license](LICENSE). The [Worker](worker.mjs) makes one outbound call, to your configured provider. The [Node server](server.mjs) runs the same handler. Neither needs a 4O2 account, SDK or network connection to `4o2.org`.

## 4o2.org Total Blackout Drill

From the repository root, run the [test](../test/escape-hatch.test.mjs) offline with Node 20+. No install or keys required.

```sh
node --test test/escape-hatch.test.mjs
```

The drill rejects requests to `4o2.org` and every subdomain with `ENOTFOUND`. It runs the actual starter scripts with a simulated DOM. The draft survives, manual tags work and the ferry completes its crossing with written lines. It then checks both APIs through the Worker handler and a Node HTTP listener. Groq replies come from memory. Both servers must make **zero requests to 4O2**.

## What moves with these tasks

This example handles bounded Run and Chat requests for text and labels. Switch the origin and credentials, and adapt browser calls as shown below. Keep a reachable provider or a working local engine.

The CLI `eject` command generates a separate server and minimal browser client. Keep the original instructions for export. A task ID alone cannot restore them. Both servers support `/v1/run` and `/v1/chat/completions`. Neither serves `/v1/responses` or signed drafts. This Worker reports usage fields and buffers generation before emitting SSE. The CLI export supports buffered calls only. Delegation, device pairing and cloud saves need separate implementations.

## Server cutover

With a provider ready, start in `escape-hatch/`. Keep the sample IDs or rename the keys in [tasks.example.json](tasks.example.json) to your existing task IDs and copy in your instructions, labels and limits. You can also supply the same map as a JSON string in `TASKS_JSON`.

**Node 20+** listens on `127.0.0.1:8787` by default. This command uses a [Groq API key](https://console.groq.com/docs/openai) already in `GROQ_API_KEY`.

```sh
UPSTREAM_API_KEY="$GROQ_API_KEY" node server.mjs
```

For a fully local run, use an [Ollama](https://docs.ollama.com/api/openai-compatibility) model already installed on the same machine.

```sh
UPSTREAM_BASE_URL=http://127.0.0.1:11434/v1 UPSTREAM_MODEL=llama3.2 UPSTREAM_API_KEY= node server.mjs
```

In a second terminal, try both routes. These local examples use the keyless loopback default.

```sh
curl -sS http://127.0.0.1:8787/v1/run --json '{"taskId":"feedback-tags","input":"Export leaves a blank page."}'
curl -sS http://127.0.0.1:8787/v1/chat/completions --json '{"model":"last-ferry","messages":[{"role":"user","content":"Midriver. The passenger sang for the crossing."}]}'
```

**Cloudflare Worker** uses the same task file. Choose a unique name in [wrangler.jsonc](wrangler.jsonc). Put `UPSTREAM_API_KEY` and a separate random `SELF_HOST_RUN_KEY` in a private [secrets file](https://developers.cloudflare.com/workers/configuration/secrets/) outside the repository as a JSON object. With Wrangler authenticated, deploy from this folder.

```sh
npx --yes wrangler@4 deploy --secrets-file "$HOME/escape-hatch.secrets.json"
```

**Switch your server client** to the new host and send `Authorization: Bearer <SELF_HOST_RUN_KEY>`. For OpenAI clients set `base_url` to the new host plus `/v1`, `api_key` to the self-hosted Run Key and `model` to the task ID. `GET /health` checks liveness. `GET /v1/models` lists task IDs.

## Browser cutover

Keep both keys on your backend. Have it authenticate users, limit requests and forward `/v1/run` with the Run Key. In either starter, set `TASK_ID`, remove the `if (!window.O4O2)` script loader and replace the `client ??= window.O4O2.connect(...)` line with the following. Keep the existing fallback and update the page’s privacy notice.

```js
client ??= {
  async run(input, { signal, maxTokens }) {
    const response = await fetch("/v1/run", {
      method: "POST", signal, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId: TASK_ID, input, maxTokens }),
    });
    if (!response.ok) throw Object.assign(new Error("Task unavailable"), { status: response.status });
    return { ...await response.json(), source: "self-hosted" };
  },
};
```

## Limits and trust

- Node accepts `HOST` and `PORT`. Set `SELF_HOST_RUN_KEY` before binding a network interface or forwarding traffic to loopback. Browser origins are denied by default. `ALLOWED_ORIGINS` accepts comma-separated exact origins such as `http://127.0.0.1:8000`. CORS alone cannot authenticate a caller.
- Set `UPSTREAM_BASE_URL` and `UPSTREAM_MODEL` in Node’s environment or Wrangler’s `vars`. Defaults are `https://api.groq.com/openai/v1` and [`openai/gpt-oss-20b`](https://console.groq.com/docs/models). For [OpenAI](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) or [OpenRouter](https://openrouter.ai/docs/quickstart), use `https://api.openai.com/v1` or `https://openrouter.ai/api/v1` with a model and key for that provider.
- This template limits requests to 65,536 bytes. Each task caps input bytes and output tokens. Chat accepts 1–24 user/assistant text turns ending in a user turn. Only the task supplies system instructions. Oversized input returns `413`. Upstream failures, including provider throttling, return `502 upstream_failure`. A proxy can also enforce its own quota and return `429`.
- Run returns `outputText` and, for labels, `outputLabel`. Chat returns `choices[0].message.content`. A quoted `"Bug."` becomes `bug`. `Sure! Bug` returns HTTP 502 with `invalid_output` in Run’s `error` or Chat’s `error.code`.
- The handler stores no prompts or replies. Check your host’s logging and your provider’s retention and costs. Receipt IDs are local to each request. Hosted grants, saves, quotas and retry deduplication are outside this template.
