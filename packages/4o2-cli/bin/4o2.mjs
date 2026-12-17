#!/usr/bin/env node

// client/cli.mjs
import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

// client/core.mjs
function operation() {
  return Date.now() + "." + crypto.randomUUID();
}
function target(base, name) {
  let url = new URL(base);
  if (!/^[a-z][a-z0-9_-]{0,47}$/.test(name) || url.origin !== base || !(url.protocol === "https:" || url.protocol === "http:" && ["127.0.0.1", "[::1]", "localhost"].includes(url.hostname)))
    throw Error("Invalid target");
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
  let headers = {};
  token && (headers.Authorization = "Bearer " + token), type && (headers["Content-Type"] = type), method === "POST" && (op ??= operation()), op && (headers["Idempotency-Key"] = op), channel && (headers["X-4O2-Channel"] = channel), mode && (headers["X-4O2-Mode"] = mode), credit !== void 0 && (headers["X-4O2-Credit"] = String(credit));
  let init = {
    method,
    headers,
    body,
    signal,
    duplex: "half",
    redirect: "error",
    credentials: "omit",
    referrerPolicy: "no-referrer"
  }, res = await fetch(target(base, name) + action + "/" + name, init).catch((e) => {
    throw op && e instanceof Error && Object.assign(e, { op }), e;
  });
  if (!res.ok)
    throw await res.body?.cancel(), Object.assign(Error("4O2 " + res.status), { status: res.status, op });
  return res;
}
var invoke = (name, body, options = {}) => request("invoke", name, "POST", body, options), receipt = async (name, op, options = {}) => (await request("receipt", name, "GET", null, { ...options, op })).json();

// client/sdk.mjs
async function ask(task, input, { onText, send = invoke, name = "text", ...options } = {}) {
  let res = await send(name, JSON.stringify([task, input]), { ...options, type: "application/json" }), op = res.headers.get("x-4o2-operation");
  try {
    return { outputText: await read(res, onText), op };
  } catch (e) {
    throw op && e instanceof Error && Object.assign(e, { op }), e;
  }
}
async function read(res, onText) {
  let ndjson = res.headers.get("content-type")?.startsWith("application/x-ndjson"), tail = "", data = "", outputText = "", done = !1, size = 0;
  function emit(value) {
    if (done) throw Error("Extra text event");
    if (!ndjson && value.trim() === "[DONE]") {
      done = !0;
      return;
    }
    let msg = JSON.parse(value);
    if (msg.error) throw Error("Provider error");
    let text = ndjson ? msg.message?.content : msg.choices?.[0]?.delta?.content;
    typeof text == "string" && text && (outputText += text, onText?.(text)), ndjson && msg.done === !0 && (done = !0);
  }
  function line(s) {
    ndjson ? s.trim() && emit(s) : s.startsWith("data:") ? data += s.slice(5) + `
` : !s && data && (emit(data), data = "");
  }
  if (await res.body?.pipeThrough(new TextDecoderStream("utf-8", { fatal: !0 })).pipeTo(new WritableStream({
    write(chunk) {
      if ((size += chunk.length) > 1048576) throw Error("Text limit");
      tail += chunk;
      let lines = tail.split(/\r\n|\r|\n/);
      tail = lines.pop() ?? "", chunk.endsWith("\r") && (tail = lines.pop() + "\r");
      for (let item of lines) line(item);
    }
  })), line(tail.trimEnd()), line(""), !done || !outputText.trim()) throw Error("Incomplete text stream");
  return outputText;
}

// client/pair.mjs
var unbase64 = (s) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
function pairing(code) {
  let bundle = code;
  if (typeof bundle == "string" && bundle.startsWith("4o2drive2_") && (bundle = JSON.parse(new TextDecoder().decode(unbase64(bundle.slice(10))))), typeof bundle == "string" || bundle?.protocol !== "4o2-drive.v2" || !/^drv_tok_[\w-]{43}$/.test(bundle.token)) throw new Error("Invalid pairing");
  return bundle;
}
function http(bundle, transport = "http") {
  let { token, httpLoopbackUrl, httpsUrl } = pairing(bundle), base = transport === "http" ? httpLoopbackUrl : httpsUrl;
  if (!base || (transport === "http" ? !/^http:\/\/(127\.0\.0\.1|\[::1\]):\d+$/.test(base) : transport !== "https" || !base?.startsWith("https://"))) throw new Error("Invalid Drive origin");
  return (name, body, { type, signal } = {}) => invoke(name, body, { base, token, type, signal, op: "" });
}

// client/cli.mjs
var help = `4O2 \xB7 V2
  4o2 init [file.html]           Save a small browser example
  4o2 ask "Give it a title" "The tide came in at noon."
  4o2 --local ask "Give it a title" < note.txt
  4o2 invoke bytes < input.bin > output.bin
  4o2 receipt NAME OPERATION
Use --local before ask or invoke with a running Drive. FOURO2_DRIVE accepts a private pairing file.
FOURO2_BASE selects an origin. FOURO2_TOKEN supplies a private grant.
Set FOURO2_TRACE=1 to print a cloud operation ID on stderr.`;
async function local(name, body, { type, signal } = {}) {
  let { FOURO2_DRIVE_BIN: binary = "4o2-drive", FOURO2_STATE_DIR: dir } = process.env, p = spawnSync(binary, dir ? ["ticket", "--state-dir", dir] : ["ticket"], { encoding: "utf8", timeout: 5e3, stdio: ["ignore", "pipe", "ignore"] });
  if (p.status !== 0) throw Error("Check 4o2-drive help ticket and start 4o2-drive serve.");
  let t = JSON.parse(p.stdout);
  if (name !== t.name || !/^http:\/\/(127\.0\.0\.1|\[::1\]):\d+$/.test(t.base)) throw Error("Check the Drive operation and loopback address.");
  let answer = await fetch(t.base + "/v2/proof", {
    method: "POST",
    body: Buffer.from(t.token.slice(4), "base64url").subarray(0, 19),
    signal,
    redirect: "error"
  });
  if (!answer.ok || Buffer.from(await answer.arrayBuffer()).toString("base64url") !== t.answer) throw Error("Drive changed");
  return invoke(name, body, { base: t.base, token: t.token, signal, type, op: "" });
}
async function stdin() {
  let chunks = [], length = 0;
  for await (let chunk of process.stdin) {
    if ((length += chunk.length) > 65536) throw Error("Text input exceeds 64 KiB");
    chunks.push(chunk);
  }
  return new TextDecoder("utf-8", { fatal: !0 }).decode(Buffer.concat(chunks));
}
async function main(argv) {
  let here = argv[0] === "--local", [command, name, value, ...extra] = here ? argv.slice(1) : argv;
  if (here && command !== "ask" && command !== "invoke") throw Error(help);
  if (!command || command === "--help") return console.log(help);
  if (command === "--version") return console.log("2.0.0");
  if (command === "init" && value === void 0) {
    let file2 = name || "4o2.html";
    return await writeFile(file2, `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Field notes \xB7 4O2</title>
<style>
body{max-width:33rem;margin:9vh auto;padding:1rem;font:1rem/1.45 system-ui;color:#18332c;background:#f5f6f1}
textarea,button{display:block;box-sizing:border-box;border:1px solid #b6c5b9;font:inherit;border-radius:.4rem;padding:.65rem 1rem;margin:.6rem 0}
textarea{width:100%;min-height:7rem}button{background:#195b4c;color:white;cursor:pointer}p{font-size:.9rem}output{font:1.4rem Georgia,serif;overflow-wrap:anywhere}
</style>
<h1>Field notes</h1>
<label>Note <textarea id="note">The tide came in at noon.</textarea></label>
<button id="go">Give it a title</button>
<p>A model provider receives the note when you click.</p>
<output id="result"></output>
<script>(()=>{function y(){return Date.now()+"."+crypto.randomUUID()}function g(n,a){let t=new URL(n);if(!/^[a-z][a-z0-9_-]{0,47}$/.test(a)||t.origin!==n||!(t.protocol==="https:"||t.protocol==="http:"&&["127.0.0.1","[::1]","localhost"].includes(t.hostname)))throw Error("Invalid target");return n+"/v2/"}async function E(n,a,t,s,{base:l="https://4o2.org",token:p,signal:c,op:o,channel:f,mode:u,type:r,credit:i}){let e={};p&&(e.Authorization="Bearer "+p),r&&(e["Content-Type"]=r),t==="POST"&&(o??=y()),o&&(e["Idempotency-Key"]=o),f&&(e["X-4O2-Channel"]=f),u&&(e["X-4O2-Mode"]=u),i!==void 0&&(e["X-4O2-Credit"]=String(i));let m={method:t,headers:e,body:s,signal:c,duplex:"half",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"},h=await fetch(g(l,a)+n+"/"+a,m).catch(d=>{throw o&&d instanceof Error&&Object.assign(d,{op:o}),d});if(!h.ok)throw await h.body?.cancel(),Object.assign(Error("4O2 "+h.status),{status:h.status,op:o});return h}var w=(n,a,t={})=>E("invoke",n,"POST",a,t);async function x(n,a,{onText:t,send:s=w,name:l="text",...p}={}){let c=await s(l,JSON.stringify([n,a]),{...p,type:"application/json"}),o=c.headers.get("x-4o2-operation");try{return{outputText:await O(c,t),op:o}}catch(f){throw o&&f instanceof Error&&Object.assign(f,{op:o}),f}}async function O(n,a){let t=n.headers.get("content-type")?.startsWith("application/x-ndjson"),s="",l="",p="",c=!1,o=0;function f(r){if(c)throw Error("Extra text event");if(!t&&r.trim()==="[DONE]"){c=!0;return}let i=JSON.parse(r);if(i.error)throw Error("Provider error");let e=t?i.message?.content:i.choices?.[0]?.delta?.content;typeof e=="string"&&e&&(p+=e,a?.(e)),t&&i.done===!0&&(c=!0)}function u(r){t?r.trim()&&f(r):r.startsWith("data:")?l+=r.slice(5)+\`
\`:!r&&l&&(f(l),l="")}if(await n.body?.pipeThrough(new TextDecoderStream("utf-8",{fatal:!0})).pipeTo(new WritableStream({write(r){if((o+=r.length)>1048576)throw Error("Text limit");s+=r;let i=s.split(/\\r\\n|\\r|\\n/);s=i.pop()??"",r.endsWith("\\r")&&(s=i.pop()+"\\r");for(let e of i)u(e)}})),u(s.trimEnd()),u(""),!c||!p.trim())throw Error("Incomplete text stream");return p}globalThis.O4O2={ask:x};})();
</script>
<script>
const go=document.querySelector('#go'), result=document.querySelector('#result');
go.onclick=async()=>{
  go.disabled=true;
  result.textContent='';
  try {
    const note=document.querySelector('#note').value;
    await O4O2.ask("Write a short title.",note,{onText:s=>result.textContent+=s});
  } catch (e) {
    result.textContent=e.status===429 ? "The shared pool is busy. Your note is still here." : "Title unavailable. Your note is still here.";
  }
  finally {go.disabled=false}
};
</script></html>
`, { flag: "wx" }), console.log("Saved " + file2);
  }
  if (!name || extra.length) throw Error(help);
  let { FOURO2_BASE: base, FOURO2_TOKEN: token, FOURO2_DRIVE: file, FOURO2_TRACE: trace } = process.env;
  if (here && file || (file || here) && (base || token || command === "receipt")) throw Error("Choose one destination");
  let send = here ? local : file ? http(JSON.parse(await readFile(file, "utf8"))) : invoke, options = { base, token, signal: AbortSignal.timeout(12e4), op: operation() };
  if (command === "receipt" && value) return console.log(JSON.stringify(await receipt(name, value, options)));
  if (!file && !here && trace === "1" && console.error(options.op), command === "ask")
    return await ask(name, value ?? await stdin(), { ...options, send, onText: (s) => process.stdout.write(s) }), process.stdout.write(`
`);
  if (command === "invoke" && !value) {
    let body = Readable.toWeb(process.stdin, { strategy: { highWaterMark: 1 } }), r = await send(
      name,
      /** @type {ReadableStream} */
      body,
      options
    );
    if (r.body) try {
      await pipeline(r.body, process.stdout);
    } catch (error) {
      throw !here && !file && error instanceof Error && Object.assign(error, { op: options.op }), error;
    }
    return;
  }
  throw Error(help);
}
main(process.argv.slice(2)).catch((error) => {
  console.error(error.code === "EEXIST" ? "File exists. Choose a new name." : error instanceof SyntaxError ? "Invalid JSON" : error.message), error.op && process.env.FOURO2_TRACE !== "1" && console.error("Operation " + error.op), process.exitCode = 1;
});
