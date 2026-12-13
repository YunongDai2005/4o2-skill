// MIT. A Node 20+ HTTP adapter for the same Worker handler.
import { readFileSync } from "node:fs";
import { createServer as httpServer } from "node:http";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import worker from "./worker.mjs";

export function createServer(env = process.env) {
  const TASKS_JSON = env.TASKS_JSON ?? readFileSync(new URL("./tasks.example.json", import.meta.url), "utf8");
  return httpServer(async (incoming, outgoing) => {
    try {
      const { method, headers, url, socket } = incoming;
      // Apply backpressure in bytes while the handler checks access.
      const body = ["GET", "HEAD"].includes(method) ? undefined : Readable.toWeb(incoming, {
        strategy: new ByteLengthQueuingStrategy({ highWaterMark: 65536 }),
      });
      const request = new Request("http://localhost" + url, { method, headers, body, duplex: "half" });
      // Only the actual socket can enable keyless loopback. Never trust the Host header.
      const localLoopback = socket.localAddress === "127.0.0.1" || socket.localAddress === "::1";
      const result = await worker.fetch(request, { ...env, TASKS_JSON, localLoopback });
      const data = Buffer.from(await result.arrayBuffer());
      outgoing.writeHead(result.status, Object.fromEntries(result.headers));
      outgoing.end(data);
    } catch {
      if (!outgoing.headersSent) outgoing.writeHead(400, { "Content-Type": "application/json" });
      outgoing.end('{"error":"invalid_request"}');
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const host = process.env.HOST || "127.0.0.1";
  const port = Number(process.env.PORT || 8787);
  if (!process.env.SELF_HOST_RUN_KEY && !["127.0.0.1", "::1"].includes(host)) {
    throw new Error("Set SELF_HOST_RUN_KEY before listening on a network interface.");
  }
  createServer().listen(port, host, function () {
    console.log("Listening on http://" + (host === "::1" ? "[::1]" : host) + ":" + this.address().port);
  });
}
