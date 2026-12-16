#!/usr/bin/env node

// client/cli.mjs
import { readFile, writeFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

// client/core.mjs
function operation() {
  return Date.now() + "." + crypto.randomUUID();
}
function target(base, name) {
  const url = new URL(base);
  if (!/^[a-z][a-z0-9_-]{0,47}$/.test(name) || url.origin !== base || !(url.protocol === "https:" || url.protocol === "http:" && ["127.0.0.1", "[::1]", "localhost"].includes(url.hostname)))
    throw new Error("Invalid capability or origin");
  return base + "/v2/";
}
async function request(action, name, method, body, {
  base = "https://4o2.org",
  token,
  signal,
  op,
  channel,
  mode,
  type,
  credit
}) {
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (type) headers["Content-Type"] = type;
  if (method === "POST") op ??= operation();
  if (op) headers["Idempotency-Key"] = op;
  if (channel) headers["X-4O2-Channel"] = channel;
  if (mode) headers["X-4O2-Mode"] = mode;
  if (credit !== void 0) headers["X-4O2-Credit"] = String(credit);
  const init = {
    method,
    headers,
    body,
    signal,
    duplex: "half",
    redirect: "error",
    credentials: "omit",
    referrerPolicy: "no-referrer"
  };
  const res = await fetch(target(base, name) + action + "/" + name, init);
  if (!res.ok) {
    await res.body?.cancel();
    throw Object.assign(new Error("4O2 " + res.status), { status: res.status, op });
  }
  return res;
}
var invoke = (name, body, options = {}) => request("invoke", name, "POST", body, options);
var receipt = async (name, op, options = {}) => (await request("receipt", name, "GET", null, { ...options, op })).json();

// client/sdk.mjs
async function ask(task, input, { onText, send = invoke, name = "text", ...options } = {}) {
  const res = await send(name, JSON.stringify([task, input]), { ...options, type: "application/json" });
  const ndjson = res.headers.get("content-type")?.startsWith("application/x-ndjson");
  let tail = "", data = "", outputText = "", done = false, size = 0;
  function emit(value) {
    if (done) throw new Error("Extra text event");
    if (value.trim() === "[DONE]") {
      done = true;
      return;
    }
    const msg = JSON.parse(value);
    if (msg.error) throw new Error("Provider error");
    const text = ndjson ? msg.message?.content : msg.choices?.[0]?.delta?.content;
    if (typeof text === "string" && text) {
      outputText += text;
      onText?.(text);
    }
    if (ndjson && msg.done) done = true;
  }
  function line(s) {
    if (ndjson) {
      if (s.trim()) emit(s);
    } else if (s.startsWith("data:")) data += s.slice(5) + "\n";
    else if (!s && data) {
      emit(data);
      data = "";
    }
  }
  if (!res.body) throw new Error("Empty stream");
  for await (const chunk of res.body.pipeThrough(new TextDecoderStream("utf-8", { fatal: true }))) {
    if ((size += chunk.length) > 1048576) throw new Error("Text limit");
    tail += chunk;
    const lines = tail.split(/\r\n|\r|\n/);
    tail = lines.pop() ?? "";
    if (chunk.endsWith("\r")) tail = lines.pop() + "\r";
    for (const item of lines) line(item);
  }
  line(tail.trimEnd());
  line("");
  if (!done || !outputText.trim()) throw new Error("Incomplete text stream");
  return { outputText, op: res.headers.get("x-4o2-operation") };
}

// client/pair.mjs
var unbase64 = (s) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
function pairing(code) {
  let bundle = code;
  if (typeof bundle === "string" && bundle.startsWith("4o2drive2_"))
    bundle = JSON.parse(new TextDecoder().decode(unbase64(bundle.slice(10))));
  if (typeof bundle === "string" || bundle?.protocol !== "4o2-drive.v2" || !/^drv_tok_[\w-]{43}$/.test(bundle.token)) throw new Error("Invalid pairing");
  return bundle;
}
function http(bundle, transport = "http") {
  const { token, httpLoopbackUrl, httpsUrl } = pairing(bundle);
  const base = transport === "http" ? httpLoopbackUrl : httpsUrl;
  if (!base || (transport === "http" ? !/^http:\/\/(127\.0\.0\.1|\[::1\]):\d+$/.test(base) : transport !== "https" || !base?.startsWith("https://"))) throw new Error("Invalid Drive origin");
  return (name, body, { type, signal } = {}) => invoke(name, body, { base, token, type, signal });
}

// client/cli.mjs
var help = `4O2 \xB7 V2
  4o2 init [file.html]           Save a small browser example
  4o2 ask "Give it a title" "The tide came in at noon."
  4o2 ask "Give it a title" < note.txt
  4o2 invoke bytes < input.bin > output.bin
  4o2 receipt NAME OPERATION
Set FOURO2_DRIVE to a private pair.json file for local calls.
FOURO2_BASE selects an origin. FOURO2_TOKEN supplies a private grant.
Set FOURO2_TRACE=1 to print a cloud operation ID on stderr.`;
var page = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Field notes</title>
<label>Note <textarea id="note">The tide came in at noon.</textarea></label>
<button id="go">Give it a title</button>
<p>A model provider receives the note when you click.</p>
<output id="result"></output>
<script src="https://4o2.org/4o2.js"></script>
<script>
const go=document.querySelector('#go'), result=document.querySelector('#result');
go.onclick=async()=>{
  go.disabled=true;
  result.textContent='';
  try {
    const note=document.querySelector('#note').value;
    await O4O2.ask("Write a short title.",note,{onText:s=>result.textContent+=s});
  } catch {result.textContent="Title unavailable. Your note is still here."}
  finally {go.disabled=false}
};
</script></html>
`;
async function stdin() {
  const chunks = [];
  let length = 0;
  for await (const chunk of process.stdin) {
    if ((length += chunk.length) > 65536) throw Error("Text input exceeds 64 KiB");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
}
async function main([command, name, value, ...extra]) {
  if (!command || command === "--help") return console.log(help);
  if (command === "--version") return console.log("2.0.0");
  if (command === "init" && !value) {
    const file2 = name || "4o2.html";
    await writeFile(file2, page, { flag: "wx" });
    return console.log("Saved " + file2);
  }
  if (!name || extra.length) throw Error(help);
  const { FOURO2_BASE: base, FOURO2_TOKEN: token, FOURO2_DRIVE: file, FOURO2_TRACE: trace } = process.env;
  if (file && (base || token || command === "receipt")) throw Error("Choose one destination");
  const send = file ? http(JSON.parse(await readFile(file, "utf8"))) : invoke;
  const options = { base, token, signal: AbortSignal.timeout(12e4), op: operation() };
  if (command === "receipt" && value) return console.log(JSON.stringify(await receipt(name, value, options)));
  if (!file && trace === "1") console.error(options.op);
  if (command === "ask") {
    await ask(name, value ?? await stdin(), { ...options, send, onText: (s) => process.stdout.write(s) });
    return process.stdout.write("\n");
  }
  if (command === "invoke" && !value) {
    const body = Readable.toWeb(process.stdin, { strategy: { highWaterMark: 1 } });
    const r = await send(
      name,
      /** @type {ReadableStream} */
      body,
      options
    );
    if (r.body) await pipeline(r.body, process.stdout);
    return;
  }
  throw Error(help);
}
main(process.argv.slice(2)).catch((error) => {
  console.error(error.code === "EEXIST" ? "File exists. Choose a new name." : error instanceof SyntaxError ? "Invalid JSON" : error.message);
  process.exitCode = 1;
});
