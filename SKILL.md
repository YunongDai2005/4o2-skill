# 4O2 Connect

[Read the full 4o2-connect skill](skills/4o2-connect/SKILL.md) for setup, working examples and verification. Install it with `npx --yes skills add YunongDai2005/4o2-skill`.

Try `O4O2.ask(task, input, { fallback })` in a browser without registration. For a permanent browser task, run `npx --yes create-4o2@latest --where browser --task "Summarize one note." --json` once in your project. Ship only the public `taskId`. Never share private management credentials or Run Keys.

- [Download a single-file client](https://4o2.org/register?platform=public-http) for Godot, Unity, Python, Swift, Rust or JavaScript without Node.js. Use public HTTP only if anyone may spend the quota.
- [Living Artifacts](https://4o2.org/living) compares rule tables locally and supports publishing, forking and syncing versions.
- [Delegate one decision](skills/4o2-connect/SKILL.md#local-first-tools-and-continuous-input) with `O4O2.delegate({ client, evaluate, outbound, verify })`. Keep known answers and missing evidence local.
- [Choose where inference runs](skills/4o2-connect/SKILL.md#local-models-and-paired-devices). Use `O4O2.configureLocal` for Ollama or an OpenAI-compatible local server. For a trusted `4o2-drive.v1` companion, use `pairDevice`, `listPairedDevices` and `unpairDevice`. External models can handle Chinese (`zh`) if supported. The Chrome adapter skips `zh`.
- Set `localPolicy` to `auto` (cloud fallback), `local-only` (no cloud inference) or `cloud-only`. Built-in adapters use `run()` for local text. `stream()` is cloud-only and rejects under `local-only`. Bundle a fallback for offline use.

[Try the HTML starters](README.md#try-a-starter)
