#!/usr/bin/env node
import{readFile as V,writeFile as $}from"node:fs/promises";import{spawnSync as q}from"node:child_process";import{Readable as X}from"node:stream";import{pipeline as H}from"node:stream/promises";function R(){return Date.now()+"."+crypto.randomUUID()}function P(e,t){let o=new URL(e);if(!/^[a-z][a-z0-9_-]{0,47}$/.test(t)||o.origin!==e||!/^https:\/\/|^http:\/\/(127\.0\.0\.1|\[::1\]|localhost)(:|$)/.test(e))throw Error("Invalid target");return e+"/v2/"}async function A(e,t,o,n,{base:f="https://4o2.org",token:i,signal:d,op:s,channel:a,mode:r,type:c,credit:l}){let u={};i&&(u.Authorization="Bearer "+i),c&&(u["Content-Type"]=c),o==="POST"&&(s??=R()),s&&(u["Idempotency-Key"]=s),a&&(u["X-4O2-Channel"]=a),r&&(u["X-4O2-Mode"]=r),l!==void 0&&(u["X-4O2-Credit"]=String(l));let m={method:o,headers:u,body:n,signal:d,duplex:"half",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"},w=await fetch(P(f,t)+e+"/"+t,m).catch(p=>{throw s&&p instanceof Error&&Object.assign(p,{op:s}),p});if(!w.ok)throw await w.body?.cancel(),Object.assign(Error("4O2 "+w.status),{status:w.status,op:s});return e==="invoke"?w:w.json()}var E=(e,t,o={})=>A("invoke",e,"POST",t,o),B=(e,t,o)=>A("receipt",e,"GET",null,{...o,op:t});async function F(e,t){let o=e.headers.get("content-type")?.startsWith("application/x-ndjson"),n="",f="",i="",d=!1,s=0;function a(c){if(d)throw Error("Invalid stream");if(!o&&c.trim()==="[DONE]"){d=!0;return}let l=JSON.parse(c);if(l.error)throw Error("Invalid stream");let u=l.choices?.[0],m=o?l.message?.content:u?.delta?.content;if(typeof m=="string"&&m&&(i+=m,t?.(m)),(o?l.done_reason:u?.finish_reason)==="length")throw Error("Truncated");o&&l.done===!0&&(d=!0)}function r(c){o?c.trim()&&a(c):c.startsWith("data:")?f+=c.slice(5)+`
`:!c&&f&&(a(f),f="")}if(await e.body?.pipeThrough(new TransformStream({transform(c,l){if((s+=c.byteLength)>2097152)throw Error("Invalid stream");l.enqueue(c)}})).pipeThrough(new TextDecoderStream("utf-8",{fatal:!0})).pipeTo(new WritableStream({write(c){n+=c;let l=n.split(/\r\n|\r|\n/);n=l.pop()??"",c.endsWith("\r")&&(n=l.pop()+"\r");for(let u of l)r(u)}})),r(n.trimEnd()),r(""),!d||!i.trim())throw Error("Incomplete text stream");return i}async function S(e,t,{tier:o,onText:n,send:f=E,name:i="text",...d}={}){if(o!==void 0&&![512,1024,2048,4096,5120].includes(o))throw RangeError("Invalid output tier");let s=await f(i,JSON.stringify(o===void 0?[e,t]:[e,t,o]),{...d,type:"application/json"}),a=s.headers.get("x-4o2-operation");try{return{outputText:await F(s,n),op:a}}catch(r){throw a&&r instanceof Error&&Object.assign(r,{op:a}),r}}import{createHash as W}from"node:crypto";import{open as z}from"node:fs/promises";async function L(e){let[t,o,n,f,i]=e;if(!t||!(e.length===1||o==="--sha256"&&n&&(e.length===3||e.length===5&&f==="--base"&&i)))throw Error("verify FILE [--sha256 DIGEST [--base ORIGIN]]");let d=await z(t,"r"),s;try{let h=await d.stat();if(!h.isFile()||h.size>131072)throw Error("Invalid task file");s=Buffer.alloc(h.size+1);let{bytesRead:g}=await d.read(s);if(g!==h.size)throw Error("Task file changed");s=s.subarray(0,g)}finally{await d.close()}let a=W("sha256").update(s).digest("hex");if(n!==void 0&&n!==a)throw Error("Task digest differs");let r=JSON.parse(new TextDecoder("utf-8",{fatal:!0}).decode(s));if(!r||Object.keys(r).sort().join()!=="fallback,input,maxInputBytes,maxOutputBytes,reply,task,tier"||[r.task,r.input,r.reply].some(h=>typeof h!="string"||!h.trim()||!h.isWellFormed())||![512,1024,2048,4096,5120].includes(r.tier)||r.fallback!=="keep-input"||!Number.isSafeInteger(r.maxInputBytes)||r.maxInputBytes>65536||!Number.isSafeInteger(r.maxOutputBytes)||r.maxOutputBytes>2097152||Buffer.byteLength(r.reply)>r.maxOutputBytes)throw Error("Invalid task vector");let{task:c,input:l,tier:u,reply:m}=r,w=JSON.stringify([c,l,u]),p=Buffer.byteLength(w);if(p>r.maxInputBytes)throw Error("Task input exceeds bound");async function y(h){let g=0,k=!0,v=l,I="refused";try{let x=await S(c,l,{tier:u,base:i??"",signal:AbortSignal.timeout(12e4),send(N,U,j){if(++g!==1||N!=="text"||U!==w||j?.type!=="application/json")throw k=!1,Error("Unexpected request");return h(N,U,j)}});Buffer.byteLength(x.outputText)<=r.maxOutputBytes?(v=x.outputText,I="complete"):I="oversized"}catch(x){x instanceof Error&&["Truncated","Incomplete text stream"].includes(x.message)&&(I=x.message)}if(!k||g!==1)throw Error("Task request differs");return{output:v,reason:I}}let O="data: "+JSON.stringify({choices:[{delta:{content:m}}]})+`

`,b=`data: [DONE]

`,G=`data: {"choices":[{"finish_reason":"length"}]}

`;for(let[h,g]of[[O+b,"complete"],[O+G+b,"Truncated"],[O,"Incomplete text stream"],["","refused"]]){let k=await y(async()=>{if(!h)throw Error("Unavailable");return new Response(h)});if(k.reason!==g||k.output!==(g==="complete"?m:l))throw Error("Task replay failed")}let _={sha256:a,tier:u,inputBytes:p,offline:"passed",fallback:r.fallback};if(!i)return _;let D=await y(async(h,g,k)=>{let v=await E(h,g,k);if(v.status!==200||!/^text\/event-stream(?:;|$)/i.test(v.headers.get("content-type")||""))throw await v.body?.cancel(),Error("Invalid SSE");return v});if(D.reason!=="complete")throw Error("Live check failed. Kept input. Do not retry automatically.");return{..._,live:"passed",outputBytes:Buffer.byteLength(D.output)}}var K=e=>Uint8Array.from(atob(e.replaceAll("-","+").replaceAll("_","/")),t=>t.charCodeAt(0));function M(e){let t=e;if(typeof t=="string"&&t.startsWith("4o2drive2_")&&(t=JSON.parse(new TextDecoder().decode(K(t.slice(10))))),typeof t=="string"||t?.protocol!=="4o2-drive.v2"||!/^drv_tok_[\w-]{43}$/.test(t.token))throw new Error("Invalid pairing");return t}function C(e,t="http"){let{token:o,httpLoopbackUrl:n,httpsUrl:f}=M(e),i=t==="http"?n:f;if(!i||(t==="http"?!/^http:\/\/(127\.0\.0\.1|\[::1\]):\d+$/.test(i):t!=="https"||!i?.startsWith("https://")))throw new Error("Invalid Drive origin");return(d,s,{type:a,signal:r}={})=>E(d,s,{base:i,token:o,type:a,signal:r,op:""})}var T=`4O2 \xB7 V2
  4o2 studio [service.mjs]       Replace a Google AI Studio browser key with a text action
  4o2 eject [worker.mjs]         Save a V2 text Worker for your own API key
  4o2 verify FILE [--sha256 DIGEST [--base ORIGIN]]
  4o2 init [file.html]           Save a small browser example
  4o2 ask "Give it a title" "The tide came in at noon."
  4o2 --direct engine.json ask "Title" < note.txt
  4o2 --local ask "Title" < note.txt
  4o2 invoke bytes < input.bin > output.bin
  4o2 receipt NAME OPERATION
Default: shared text, approved cash can precede elastic Google. No account or install needed.
FOURO2_TOKEN spends a reserved slot per priority attempt. No throughput guarantee.
--direct engine.json: Ollama, OpenAI-compatible or raw loopback.
Keep local.mjs beside setup.mjs. Use a private owner-only JSON file.
--local: optional Drive ticket. FOURO2_DRIVE: pairing file.
FOURO2_BASE selects an origin without a trailing slash.
FOURO2_TRACE=1 prints an operation ID on stderr, even before admission.`;async function Y(e,t,{type:o,signal:n}={}){let{FOURO2_DRIVE_BIN:f="4o2-drive",FOURO2_STATE_DIR:i}=process.env,s=q(f,i?["ticket","--state-dir",i]:["ticket"],{encoding:"utf8",timeout:5e3,stdio:["ignore","pipe","ignore"]});if(s.status!==0)throw Error("Check 4o2-drive help ticket and start 4o2-drive serve.");let a=JSON.parse(s.stdout);if(e!==a.name||!/^http:\/\/(127\.0\.0\.1|\[::1\]):\d+$/.test(a.base))throw Error("Check the Drive operation and loopback address.");let r=await fetch(a.base+"/v2/proof",{method:"POST",body:Buffer.from(a.token.slice(4),"base64url").subarray(0,19),signal:n,redirect:"error"});if(!r.ok||Buffer.from(await r.arrayBuffer()).toString("base64url")!==a.answer)throw Error("Drive changed");return E(e,t,{base:a.base,token:a.token,signal:n,type:o,op:""})}async function J(){let e=[],t=0;for await(let o of process.stdin){if((t+=o.length)>65536)throw Error("Text input exceeds 64 KiB");e.push(o)}return new TextDecoder("utf-8",{fatal:!0}).decode(Buffer.concat(e))}async function Q(e){if(process.env.FOURO2_LOCAL!==void 0)throw Error("Choose one destination. Unset FOURO2_LOCAL and use --direct engine.json.");let t;if(e[0]==="--direct"){if(!e[1])throw Error(T);t=e[1],e=e.slice(2)}let o=e[0]==="--local",[n,f,i,...d]=o?e.slice(1):e;if((o||t)&&n!=="ask"&&n!=="invoke")throw Error(T);if(!n||n==="--help")return console.log(T);if(n==="--version")return console.log("2.0.3");if(i===void 0&&["studio","eject","init"].includes(n)){let p=n==="studio",y=n==="eject",O=f||(p?"service.mjs":y?"worker.mjs":"4o2.html");return await $(O,p?`const base = "https://4o2.org"
const task = "Give this field observation a short title."

function E(){return Date.now()+"."+crypto.randomUUID()}function y(r,o){let t=new URL(r);if(!/^[a-z][a-z0-9_-]{0,47}$/.test(o)||t.origin!==r||!/^https:\\/\\/|^http:\\/\\/(127\\.0\\.0\\.1|\\[::1\\]|localhost)(:|$)/.test(r))throw Error("Invalid target");return r+"/v2/"}async function T(r,o,t,a,{base:c="https://4o2.org",token:u,signal:p,op:s,channel:l,mode:f,type:e,credit:n}){let i={};u&&(i.Authorization="Bearer "+u),e&&(i["Content-Type"]=e),t==="POST"&&(s??=E()),s&&(i["Idempotency-Key"]=s),l&&(i["X-4O2-Channel"]=l),f&&(i["X-4O2-Mode"]=f),n!==void 0&&(i["X-4O2-Credit"]=String(n));let d={method:t,headers:i,body:a,signal:p,duplex:"half",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"},h=await fetch(y(c,o)+r+"/"+o,d).catch(m=>{throw s&&m instanceof Error&&Object.assign(m,{op:s}),m});if(!h.ok)throw await h.body?.cancel(),Object.assign(Error("4O2 "+h.status),{status:h.status,op:s});return r==="invoke"?h:h.json()}var w=(r,o,t={})=>T("invoke",r,"POST",o,t);async function g(r,o){let t=r.headers.get("content-type")?.startsWith("application/x-ndjson"),a="",c="",u="",p=!1,s=0;function l(e){if(p)throw Error("Invalid stream");if(!t&&e.trim()==="[DONE]"){p=!0;return}let n=JSON.parse(e);if(n.error)throw Error("Invalid stream");let i=n.choices?.[0],d=t?n.message?.content:i?.delta?.content;if(typeof d=="string"&&d&&(u+=d,o?.(d)),(t?n.done_reason:i?.finish_reason)==="length")throw Error("Truncated");t&&n.done===!0&&(p=!0)}function f(e){t?e.trim()&&l(e):e.startsWith("data:")?c+=e.slice(5)+\`
\`:!e&&c&&(l(c),c="")}if(await r.body?.pipeThrough(new TransformStream({transform(e,n){if((s+=e.byteLength)>2097152)throw Error("Invalid stream");n.enqueue(e)}})).pipeThrough(new TextDecoderStream("utf-8",{fatal:!0})).pipeTo(new WritableStream({write(e){a+=e;let n=a.split(/\\r\\n|\\r|\\n/);a=n.pop()??"",e.endsWith("\\r")&&(a=n.pop()+"\\r");for(let i of n)f(i)}})),f(a.trimEnd()),f(""),!p||!u.trim())throw Error("Incomplete text stream");return u}async function x(r,o,{tier:t,onText:a,send:c=w,name:u="text",...p}={}){if(t!==void 0&&![512,1024,2048,4096,5120].includes(t))throw RangeError("Invalid output tier");let s=await c(u,JSON.stringify(t===void 0?[r,o]:[r,o,t]),{...p,type:"application/json"}),l=s.headers.get("x-4o2-operation");try{return{outputText:await g(s,a),op:l}}catch(f){throw l&&f instanceof Error&&Object.assign(f,{op:l}),f}}function k(r,{signal:o,onText:t,tier:a,op:c}={}){return x(task,r,{base,signal:o,onText:t,tier:a,op:c})}export{k as title};
`:y?`// Bind a dedicated D1 as DB. DAILY_CALLS limits attempts per UTC day.
// Protect this anonymous route separately. Origin is a browser check only.
async function reserve(db, op, limit) {
  const results = await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS attempts(op TEXT PRIMARY KEY, day INTEGER NOT NULL) STRICT'),
    db.prepare('CREATE INDEX IF NOT EXISTS by_day ON attempts(day)'),
    // Keep yesterday too. Older operation keys fail the freshness check.
    db.prepare('DELETE FROM attempts WHERE day < unixepoch()/86400-1'),
    db.prepare(\`INSERT INTO attempts SELECT ?, unixepoch()/86400
      WHERE (SELECT count(*) FROM attempts WHERE day=unixepoch()/86400) < ?
      ON CONFLICT(op) DO NOTHING RETURNING op\`).bind(op, limit)
  ])
  return results.at(-1).results.length
}

export default {
  fetch(request, env) {
    return text(request, env, env.APP_ORIGIN, reserve)
  }
}

export async function text(request, env, origin, admit, invitation) {
  const { API_KEY, MODEL, UPSTREAM, DB, DAILY_CALLS = '100' } = env
  const { method, headers } = request
  const url = new URL(request.url)
  const cors = {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST',
    'access-control-allow-headers': 'Content-Type, Idempotency-Key',
    'access-control-expose-headers': 'X-4O2-Operation',
    'cache-control': 'no-store'
  }
  const fail = status => new Response(null, { status, headers: cors })
  if (url.pathname !== '/v2/invoke/text' || url.search) return fail(404)
  if (!origin || (headers.has('origin') && headers.get('origin') !== origin) ||
      (!invitation && headers.has('authorization'))) return fail(403)
  if (method === 'OPTIONS') return fail(204)
  if (method !== 'POST') return fail(405)
  const op = headers.get('idempotency-key') ?? Date.now()+'.'+crypto.randomUUID()
  if (!/^\\d{13}\\.[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(op)) return fail(400)
  const target = URL.parse(UPSTREAM)
  if (!API_KEY || !MODEL || target?.protocol !== 'https:' || target.username ||
      target.password || /[?#]/.test(target.href) || !DB ||
      !/^\\d+$/.test(DAILY_CALLS) || !Number.isSafeInteger(+DAILY_CALLS)) return fail(503)
  if (!request.body) return fail(400)
  const upload = AbortSignal.any([request.signal, AbortSignal.timeout(15000)])
  const bytes = new Uint8Array(65536)
  let n = 0, pair
  try {
    await request.body.pipeTo(new WritableStream({
      write(chunk) {
        n += chunk.byteLength
        if (n > bytes.length) throw Error('input limit')
        bytes.set(chunk, n - chunk.byteLength)
      }
    }), { signal: upload })
    pair = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, n)))
    if (!Array.isArray(pair) || !(pair.length === 2 ||
        pair.length === 3 && [512,1024,2048,4096,5120].includes(pair[2])) ||
        pair.slice(0,2).some(x => typeof x !== 'string' || !x.trim())) return fail(400)
  } catch { return fail(upload.aborted ? 408 : n > bytes.length ? 413 : 400) }

  if (Math.abs(Date.now() - Number(op.slice(0,13))) > 60000) return fail(400)
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(120000)])
  try {
    signal.throwIfAborted()
    if (!await admit(DB, op, +DAILY_CALLS, invitation)) return fail(429)
  } catch { return fail(503) }
  // Once reserved, never refund or retry an uncertain dispatch.
  try {
    signal.throwIfAborted()
    const res = await fetch(target, {
      method, signal, redirect: 'manual',
      headers: { authorization: 'Bearer ' + API_KEY, 'content-type': 'application/json', accept: 'text/event-stream' },
      body: JSON.stringify({ model: MODEL, stream: true, max_completion_tokens: pair[2] ?? 2048,
        store: invitation ? false : undefined,
        messages: [{ role: 'system', content: pair[0] }, { role: 'user', content: pair[1] }] })
    })
    if (res.status !== 200 || !res.body || !/^text\\/event-stream(?:;|$)/i.test(res.headers.get('content-type') || '')) {
      await res.body?.cancel()
      return fail(502)
    }
    let sent = 0
    const stream = res.body.pipeThrough(new TransformStream({
      transform(chunk, sink) {
        if ((sent += chunk.byteLength) > 2097152) throw Error('output limit')
        sink.enqueue(chunk)
      }
    }), { signal })
    return new Response(stream, {
      headers: { ...cors, 'content-type': 'text/event-stream', 'x-4o2-operation': op }
    })
  } catch { return fail(502) }
}
`:`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Field notes \xB7 4O2</title>
<style>
body{max-width:33rem;margin:9vh auto;padding:1rem;font:1rem/1.45 system-ui}
textarea,button{display:block;box-sizing:border-box;font:inherit;padding:.65rem 1rem;margin:.6rem 0}
textarea{width:100%;min-height:7rem}button{background:#195b4c;color:white}output{font:1.4rem Georgia,serif;overflow-wrap:anywhere}
</style>
<h1>Field notes</h1>
<label>Note <textarea id="note">The tide came in at noon.</textarea></label>
<button id="go">Give it a title</button>
<p>Multiple providers may receive this note when you click.</p>
<output id="result"></output>
<script>(()=>{function E(){return Date.now()+"."+crypto.randomUUID()}function T(e,i){let t=new URL(e);if(!/^[a-z][a-z0-9_-]{0,47}$/.test(i)||t.origin!==e||!/^https:\\/\\/|^http:\\/\\/(127\\.0\\.0\\.1|\\[::1\\]|localhost)(:|$)/.test(e))throw Error("Invalid target");return e+"/v2/"}async function y(e,i,t,c,{base:l="https://4o2.org",token:u,signal:p,op:a,channel:f,mode:s,type:r,credit:n}){let o={};u&&(o.Authorization="Bearer "+u),r&&(o["Content-Type"]=r),t==="POST"&&(a??=E()),a&&(o["Idempotency-Key"]=a),f&&(o["X-4O2-Channel"]=f),s&&(o["X-4O2-Mode"]=s),n!==void 0&&(o["X-4O2-Credit"]=String(n));let d={method:t,headers:o,body:c,signal:p,duplex:"half",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"},h=await fetch(T(l,i)+e+"/"+i,d).catch(m=>{throw a&&m instanceof Error&&Object.assign(m,{op:a}),m});if(!h.ok)throw await h.body?.cancel(),Object.assign(Error("4O2 "+h.status),{status:h.status,op:a});return e==="invoke"?h:h.json()}var w=(e,i,t={})=>y("invoke",e,"POST",i,t);async function g(e,i){let t=e.headers.get("content-type")?.startsWith("application/x-ndjson"),c="",l="",u="",p=!1,a=0;function f(r){if(p)throw Error("Invalid stream");if(!t&&r.trim()==="[DONE]"){p=!0;return}let n=JSON.parse(r);if(n.error)throw Error("Invalid stream");let o=n.choices?.[0],d=t?n.message?.content:o?.delta?.content;if(typeof d=="string"&&d&&(u+=d,i?.(d)),(t?n.done_reason:o?.finish_reason)==="length")throw Error("Truncated");t&&n.done===!0&&(p=!0)}function s(r){t?r.trim()&&f(r):r.startsWith("data:")?l+=r.slice(5)+\`
\`:!r&&l&&(f(l),l="")}if(await e.body?.pipeThrough(new TransformStream({transform(r,n){if((a+=r.byteLength)>2097152)throw Error("Invalid stream");n.enqueue(r)}})).pipeThrough(new TextDecoderStream("utf-8",{fatal:!0})).pipeTo(new WritableStream({write(r){c+=r;let n=c.split(/\\r\\n|\\r|\\n/);c=n.pop()??"",r.endsWith("\\r")&&(c=n.pop()+"\\r");for(let o of n)s(o)}})),s(c.trimEnd()),s(""),!p||!u.trim())throw Error("Incomplete text stream");return u}async function x(e,i,{tier:t,onText:c,send:l=w,name:u="text",...p}={}){if(t!==void 0&&![512,1024,2048,4096,5120].includes(t))throw RangeError("Invalid output tier");let a=await l(u,JSON.stringify(t===void 0?[e,i]:[e,i,t]),{...p,type:"application/json"}),f=a.headers.get("x-4o2-operation");try{return{outputText:await g(a,c),op:f}}catch(s){throw f&&s instanceof Error&&Object.assign(s,{op:f}),s}}globalThis.O4O2={ask:x};})();
</script>
<script>
const [note,go,result]=document.querySelectorAll("#note,#go,#result");
let job;
note.oninput=()=>{
  job?.abort();
  result.value='';
  go.disabled=false;
};
go.onclick=async()=>{
  const task="Write a short title.", input=note.value;
  if (!input.trim()) return note.focus();
  const bytes=new Blob([JSON.stringify([task,input])]).size;
  if (bytes>65536) return result.value=bytes+" / 65536 UTF-8 bytes. Shorten the note.";
  job=new AbortController();
  const {signal}=job;
  go.disabled=true;
  result.value='';
  try {
    await O4O2.ask(task,input,{signal,onText:s=>{if(!signal.aborted) result.value+=s}});
  } catch (e) {
    if (!signal.aborted) result.value=e.status===429 ? "Busy" : e.message==="Truncated" ? "Truncated" : "Title unavailable";
  }
  finally {if(!signal.aborted) go.disabled=false}
};
</script></html>
`,{flag:"wx"}),console.log("Saved "+O+(y?". Bind a dedicated D1 as DB. Set API_KEY, MODEL, UPSTREAM and APP_ORIGIN (no trailing slash). DAILY_CALLS defaults to 100 UTC.":p?". Remove client keys, Vite key injection and the Google browser SDK. Rotate any exposed key.":""))}if(n==="verify")return console.log(JSON.stringify(await L(e.slice(1))));if(!f||d.length)throw Error(T);let{FOURO2_BASE:s,FOURO2_TOKEN:a,FOURO2_DRIVE:r,FOURO2_TRACE:c}=process.env;if(t!==void 0){if(!t||o||r||s||a)throw Error("Choose one destination");let{direct:p}=await import("./local.mjs");return p(t,n,f,i,J)}if(o&&r||(r||o)&&(s||a||n==="receipt"))throw Error("Choose one destination");let l=o?Y:r?C(JSON.parse(await V(r,"utf8"))):E,u=n==="ask"?i??await J():"",m={base:s,token:a,signal:AbortSignal.timeout(12e4),op:R()};if(n==="receipt"&&i)return console.log(JSON.stringify(await B(f,i,m)));let w=p=>{p&&c==="1"&&console.error(p)};if(n==="ask"){let{op:p}=await S(f,u,{...m,send:l,onText:y=>process.stdout.write(y)});return w(p),process.stdout.write(`
`)}if(n==="invoke"&&!i){let p=X.toWeb(process.stdin,{strategy:{highWaterMark:1}}),y=await l(f,p,m),O=y.headers.get("x-4o2-operation");if(y.body)try{await H(y.body,process.stdout)}catch(b){throw O&&b instanceof Error&&Object.assign(b,{op:O}),b}w(O);return}throw Error(T)}Q(process.argv.slice(2)).catch(e=>{e.op&&process.env.FOURO2_TRACE==="1"&&console.error(e.op),console.error(e.code==="EEXIST"?"File exists. Choose a new name.":e.code==="ERR_MODULE_NOT_FOUND"?"Save tools/local.mjs beside setup.mjs.":e instanceof SyntaxError?"Invalid JSON":e.message),e.op&&process.env.FOURO2_TRACE!=="1"&&console.error("Operation "+e.op),process.exitCode=1});
