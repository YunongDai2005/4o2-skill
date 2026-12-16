# 4O2 Connect

[Read the full 4o2-connect skill](skills/4o2-connect/SKILL.md) for setup, working examples and verification. Install it with `npx --yes skills add YunongDai2005/4o2-skill`.

For a [signed draft](examples/00-five-line-quickstart.html) on localhost or a hosted page, use `O4O2.ask(task, input)`. Allow 1,024 characters for `task` and 4,096 for `input` (Unicode code points). The current gateway code caps the signed request at 32,768 UTF-8 bytes. Older deployments can cap it at 8,192 UTF-8 bytes. Show the result’s `source` and keep the input on `413` (too large) or `429` (capacity or quota).

For a registered browser task, run `npx --yes create-4o2@latest --where browser --task "Summarize one note." --json` once. Ship only the public `taskId` and call `O4O2.connect(taskId).run(input)`. Keep instructions for recovery. Never share private management credentials or Run Keys.

- **Task limits.** New tasks default to OH/1. Chat accepts 1–1,024 messages within 2,016,384 bytes. The default input budget is 2 MB (2,000,000 bytes). Task limits can be lower.
- **Lifetime.** The default 72-hour TTL applies to unclaimed empty shells. The current cleanup code preserves configured tasks. Verify older deployments before relying on that protection.
- [Download a single-file client](https://4o2.org/register?platform=public-http) for Godot, Unity, Python, Swift, Rust or JavaScript without Node.js. Use public HTTP only if anyone may spend the quota.
- [Living Artifacts](https://4o2.org/living) compares rule tables locally and supports publishing, forking and syncing versions.
- [Delegate one decision](skills/4o2-connect/SKILL.md#local-first-tools-and-continuous-input) with `O4O2.delegate({ client, evaluate, outbound, verify })`. Keep known answers and missing evidence local.
- [Choose where inference runs](skills/4o2-connect/SKILL.md#local-models-and-paired-devices). Use `O4O2.configureLocal` for Ollama or an OpenAI-compatible local server. For a trusted `4o2-drive.v1` companion, use `pairDevice`, `listPairedDevices` and `unpairDevice`. External models can handle Chinese (`zh`) if supported. The Chrome adapter skips `zh`.
- **Drive pairing.** Re-pair pinned clients after the 13-day leaf certificate rotates. Renewal can begin with under 48 hours left or earlier if addresses change.
- **Private input.** Set `localPolicy: 'local-only'` when input must never fall back to cloud inference. The default `auto` permits cloud fallback. Built-in adapters use `run()` for local text. `stream()` is cloud-only and rejects under `local-only`. Bundle the SDK, instructions and a fallback for offline use.

[Try the HTML starters](README.md#try-a-starter)
