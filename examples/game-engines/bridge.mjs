// Install in the web export after the host has checked permission to send.
export function game(ask, { mode } = {}) {
  if (mode !== undefined && mode !== "restricted") throw new TypeError("Invalid game mode")
  return async function run4O2(cue, complete) {
    let result = { ok: false }
    try {
      if (typeof cue === "string" && cue.trim() && cue.length <= 512) {
        const { outputText } = await ask("Give one hint as the gatekeeper.", cue, {
          ...(mode ? { mode } : {}),
          signal: AbortSignal.timeout(8000)
        })
        const line = outputText.trim()
        if (line && line.length <= 120 && !/[\r\n<>{}]/.test(line)) result = { ok: true, line }
      }
    } catch {
      // The game keeps its written line.
    }
    complete(JSON.stringify(result))
  }
}
