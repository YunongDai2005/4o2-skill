#!/usr/bin/env node
import{readFile as j,writeFile as A}from"node:fs/promises";import{spawnSync as D}from"node:child_process";import{Readable as N}from"node:stream";import{pipeline as C}from"node:stream/promises";function v(){return Date.now()+"."+crypto.randomUUID()}function _(e,t){let o=new URL(e);if(!/^[a-z][a-z0-9_-]{0,47}$/.test(t)||o.origin!==e||!/^https:\/\/|^http:\/\/(127\.0\.0\.1|\[::1\]|localhost)(:|$)/.test(e))throw Error("Invalid target");return e+"/v2/"}async function k(e,t,o,r,{base:c="https://4o2.org",token:n,signal:u,op:a,channel:i,mode:s,type:l,credit:p}){let d={};n&&(d.Authorization="Bearer "+n),l&&(d["Content-Type"]=l),o==="POST"&&(a??=v()),a&&(d["Idempotency-Key"]=a),i&&(d["X-4O2-Channel"]=i),s&&(d["X-4O2-Mode"]=s),p!==void 0&&(d["X-4O2-Credit"]=String(p));let h={method:o,headers:d,body:r,signal:u,duplex:"half",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"},w=await fetch(_(c,t)+e+"/"+t,h).catch(f=>{throw a&&f instanceof Error&&Object.assign(f,{op:a}),f});if(!w.ok)throw await w.body?.cancel(),Object.assign(Error("4O2 "+w.status),{status:w.status,op:a});return e==="invoke"?w:w.json()}var O=(e,t,o={})=>k("invoke",e,"POST",t,o),b=(e,t,o)=>k("receipt",e,"GET",null,{...o,op:t});async function T(e,t){let o=e.headers.get("content-type")?.startsWith("application/x-ndjson"),r="",c="",n="",u=!1,a=0;function i(l){if(u)throw Error("Invalid stream");if(!o&&l.trim()==="[DONE]"){u=!0;return}let p=JSON.parse(l);if(p.error)throw Error("Invalid stream");let d=p.choices?.[0],h=o?p.message?.content:d?.delta?.content;if(typeof h=="string"&&h&&(n+=h,t?.(h)),(o?p.done_reason:d?.finish_reason)==="length")throw Error("Truncated");o&&p.done===!0&&(u=!0)}function s(l){o?l.trim()&&i(l):l.startsWith("data:")?c+=l.slice(5)+`
`:!l&&c&&(i(c),c="")}if(await e.body?.pipeThrough(new TransformStream({transform(l,p){if((a+=l.byteLength)>2097152)throw Error("Invalid stream");p.enqueue(l)}})).pipeThrough(new TextDecoderStream("utf-8",{fatal:!0})).pipeTo(new WritableStream({write(l){r+=l;let p=r.split(/\r\n|\r|\n/);r=p.pop()??"",l.endsWith("\r")&&(r=p.pop()+"\r");for(let d of p)s(d)}})),s(r.trimEnd()),s(""),!u||!n.trim())throw Error("Incomplete text stream");return n}async function x(e,t,{tier:o,onText:r,send:c=O,name:n="text",...u}={}){if(o!==void 0&&![512,1024,2048,4096,5120].includes(o))throw RangeError("Invalid output tier");let a=await c(n,JSON.stringify(o===void 0?[e,t]:[e,t,o]),{...u,type:"application/json"}),i=a.headers.get("x-4o2-operation");try{return{outputText:await T(a,r),op:i}}catch(s){throw i&&s instanceof Error&&Object.assign(s,{op:i}),s}}var I=e=>Uint8Array.from(atob(e.replaceAll("-","+").replaceAll("_","/")),t=>t.charCodeAt(0));function U(e){let t=e;if(typeof t=="string"&&t.startsWith("4o2drive2_")&&(t=JSON.parse(new TextDecoder().decode(I(t.slice(10))))),typeof t=="string"||t?.protocol!=="4o2-drive.v2"||!/^drv_tok_[\w-]{43}$/.test(t.token))throw new Error("Invalid pairing");return t}function R(e,t="http"){let{token:o,httpLoopbackUrl:r,httpsUrl:c}=U(e),n=t==="http"?r:c;if(!n||(t==="http"?!/^http:\/\/(127\.0\.0\.1|\[::1\]):\d+$/.test(n):t!=="https"||!n?.startsWith("https://")))throw new Error("Invalid Drive origin");return(u,a,{type:i,signal:s}={})=>O(u,a,{base:n,token:o,type:i,signal:s,op:""})}var g=`4O2 \xB7 V2
  4o2 studio [service.mjs]       Replace a Google AI Studio browser key with a text action
  4o2 eject [worker.mjs]         Save a V2 text Worker for your own API key
  4o2 init [file.html]           Save a small browser example
  4o2 ask "Give it a title" "The tide came in at noon."
  4o2 --direct engine.json ask "Title" < note.txt
  4o2 --local ask "Title" < note.txt
  4o2 invoke bytes < input.bin > output.bin
  4o2 receipt NAME OPERATION
Default: shared text, cyclic capacity first. No account or install needed.
FOURO2_TOKEN spends a reserved slot per priority attempt. No throughput guarantee.
--direct engine.json: Ollama, OpenAI-compatible or raw loopback.
Keep local.mjs beside setup.mjs. Use a private owner-only JSON file.
--local: optional Drive ticket. FOURO2_DRIVE: pairing file.
FOURO2_BASE selects an origin without a trailing slash.
FOURO2_TRACE=1 prints an operation ID on stderr, even before admission.`;async function F(e,t,{type:o,signal:r}={}){let{FOURO2_DRIVE_BIN:c="4o2-drive",FOURO2_STATE_DIR:n}=process.env,a=D(c,n?["ticket","--state-dir",n]:["ticket"],{encoding:"utf8",timeout:5e3,stdio:["ignore","pipe","ignore"]});if(a.status!==0)throw Error("Check 4o2-drive help ticket and start 4o2-drive serve.");let i=JSON.parse(a.stdout);if(e!==i.name||!/^http:\/\/(127\.0\.0\.1|\[::1\]):\d+$/.test(i.base))throw Error("Check the Drive operation and loopback address.");let s=await fetch(i.base+"/v2/proof",{method:"POST",body:Buffer.from(i.token.slice(4),"base64url").subarray(0,19),signal:r,redirect:"error"});if(!s.ok||Buffer.from(await s.arrayBuffer()).toString("base64url")!==i.answer)throw Error("Drive changed");return O(e,t,{base:i.base,token:i.token,signal:r,type:o,op:""})}async function S(){let e=[],t=0;for await(let o of process.stdin){if((t+=o.length)>65536)throw Error("Text input exceeds 64 KiB");e.push(o)}return new TextDecoder("utf-8",{fatal:!0}).decode(Buffer.concat(e))}async function L(e){if(process.env.FOURO2_LOCAL!==void 0)throw Error("Choose one destination. Unset FOURO2_LOCAL and use --direct engine.json.");let t;if(e[0]==="--direct"){if(!e[1])throw Error(g);t=e[1],e=e.slice(2)}let o=e[0]==="--local",[r,c,n,...u]=o?e.slice(1):e;if((o||t)&&r!=="ask"&&r!=="invoke")throw Error(g);if(!r||r==="--help")return console.log(g);if(r==="--version")return console.log("2.0.2");if(n===void 0&&["studio","eject","init"].includes(r)){let f=r==="studio",m=r==="eject",E=c||(f?"service.mjs":m?"worker.mjs":"4o2.html");return await A(E,f?`const base = "https://4o2.org"
const task = "Give this field observation a short title."

function E(){return Date.now()+"."+crypto.randomUUID()}function y(r,o){let t=new URL(r);if(!/^[a-z][a-z0-9_-]{0,47}$/.test(o)||t.origin!==r||!/^https:\\/\\/|^http:\\/\\/(127\\.0\\.0\\.1|\\[::1\\]|localhost)(:|$)/.test(r))throw Error("Invalid target");return r+"/v2/"}async function T(r,o,t,c,{base:l="https://4o2.org",token:u,signal:p,op:a,channel:f,mode:s,type:e,credit:n}){let i={};u&&(i.Authorization="Bearer "+u),e&&(i["Content-Type"]=e),t==="POST"&&(a??=E()),a&&(i["Idempotency-Key"]=a),f&&(i["X-4O2-Channel"]=f),s&&(i["X-4O2-Mode"]=s),n!==void 0&&(i["X-4O2-Credit"]=String(n));let d={method:t,headers:i,body:c,signal:p,duplex:"half",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"},h=await fetch(y(l,o)+r+"/"+o,d).catch(m=>{throw a&&m instanceof Error&&Object.assign(m,{op:a}),m});if(!h.ok)throw await h.body?.cancel(),Object.assign(Error("4O2 "+h.status),{status:h.status,op:a});return r==="invoke"?h:h.json()}var w=(r,o,t={})=>T("invoke",r,"POST",o,t);async function g(r,o){let t=r.headers.get("content-type")?.startsWith("application/x-ndjson"),c="",l="",u="",p=!1,a=0;function f(e){if(p)throw Error("Invalid stream");if(!t&&e.trim()==="[DONE]"){p=!0;return}let n=JSON.parse(e);if(n.error)throw Error("Invalid stream");let i=n.choices?.[0],d=t?n.message?.content:i?.delta?.content;if(typeof d=="string"&&d&&(u+=d,o?.(d)),(t?n.done_reason:i?.finish_reason)==="length")throw Error("Truncated");t&&n.done===!0&&(p=!0)}function s(e){t?e.trim()&&f(e):e.startsWith("data:")?l+=e.slice(5)+\`
\`:!e&&l&&(f(l),l="")}if(await r.body?.pipeThrough(new TransformStream({transform(e,n){if((a+=e.byteLength)>2097152)throw Error("Invalid stream");n.enqueue(e)}})).pipeThrough(new TextDecoderStream("utf-8",{fatal:!0})).pipeTo(new WritableStream({write(e){c+=e;let n=c.split(/\\r\\n|\\r|\\n/);c=n.pop()??"",e.endsWith("\\r")&&(c=n.pop()+"\\r");for(let i of n)s(i)}})),s(c.trimEnd()),s(""),!p||!u.trim())throw Error("Incomplete text stream");return u}async function x(r,o,{tier:t,onText:c,send:l=w,name:u="text",...p}={}){if(t!==void 0&&![512,1024,2048,4096,5120].includes(t))throw RangeError("Invalid output tier");let a=await l(u,JSON.stringify(t===void 0?[r,o]:[r,o,t]),{...p,type:"application/json"}),f=a.headers.get("x-4o2-operation");try{return{outputText:await g(a,c),op:f}}catch(s){throw f&&s instanceof Error&&Object.assign(s,{op:f}),s}}function k(r,{signal:o,onText:t}={}){return x(task,r,{base,signal:o,onText:t})}export{k as title};
`:m?`// V2 text Worker. Put your own access and spend limits in front of this route.
// API_KEY is a server secret. UPSTREAM is a full HTTPS chat completions URL.
export default {
  async fetch(request, { APP_ORIGIN, API_KEY, UPSTREAM, MODEL }) {
    const { method, headers, signal } = request
    const url = new URL(request.url)
    const origin = headers.get('origin')
    const cors = {
      'access-control-allow-origin': APP_ORIGIN,
      'access-control-allow-methods': 'POST',
      'access-control-allow-headers': 'Content-Type, Idempotency-Key',
      'cache-control': 'no-store'
    }
    const fail = status => new Response(null, { status, headers: cors })
    if (url.pathname !== '/v2/invoke/text' || url.search) return fail(404)
    if (!APP_ORIGIN || origin && origin !== APP_ORIGIN || headers.has('authorization')) return fail(403)
    if (method === 'OPTIONS') return fail(204)
    if (method !== 'POST') return fail(405)
    if (!API_KEY || !MODEL || !UPSTREAM?.startsWith('https://')) return fail(503)
    let pair
    try {
      const bytes = new Uint8Array(16384)
      let n = 0
      for await (const chunk of request.body) {
        if (n + chunk.length > bytes.length) return fail(413)
        bytes.set(chunk, n)
        n += chunk.length
      }
      pair = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, n)))
      if (!Array.isArray(pair) || pair.length !== 2 || pair.some(x => typeof x !== 'string' || !x.trim())) return fail(400)
    } catch { return fail(400) }
    try {
      const res = await fetch(UPSTREAM, {
        method, signal, redirect: 'manual',
        headers: { authorization: 'Bearer ' + API_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ model: MODEL, stream: true, max_completion_tokens: 512,
          messages: [{ role: 'system', content: pair[0] }, { role: 'user', content: pair[1] }] })
      })
      if (!res.ok || !res.body || !/^text\\/event-stream(;|$)/i.test(res.headers.get('content-type'))) {
        await res.body?.cancel()
        return fail(502)
      }
      return new Response(res.body, { headers: { ...cors, 'content-type': 'text/event-stream' } })
    } catch { return fail(502) }
  }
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
`,{flag:"wx"}),console.log("Saved "+E+(m?". Set API_KEY, MODEL, UPSTREAM and APP_ORIGIN (no trailing slash) on your host.":f?". Remove client keys, Vite key injection and the Google browser SDK. Rotate any exposed key.":""))}if(!c||u.length)throw Error(g);let{FOURO2_BASE:a,FOURO2_TOKEN:i,FOURO2_DRIVE:s,FOURO2_TRACE:l}=process.env;if(t!==void 0){if(!t||o||s||a||i)throw Error("Choose one destination");let{direct:f}=await import("./local.mjs");return f(t,r,c,n,S)}if(o&&s||(s||o)&&(a||i||r==="receipt"))throw Error("Choose one destination");let p=o?F:s?R(JSON.parse(await j(s,"utf8"))):O,d=r==="ask"?n??await S():"",h={base:a,token:i,signal:AbortSignal.timeout(12e4),op:v()};if(r==="receipt"&&n)return console.log(JSON.stringify(await b(c,n,h)));let w=f=>{f&&l==="1"&&console.error(f)};if(r==="ask"){let{op:f}=await x(c,d,{...h,send:p,onText:m=>process.stdout.write(m)});return w(f),process.stdout.write(`
`)}if(r==="invoke"&&!n){let f=N.toWeb(process.stdin,{strategy:{highWaterMark:1}}),m=await p(c,f,h),E=m.headers.get("x-4o2-operation");if(m.body)try{await C(m.body,process.stdout)}catch(y){throw E&&y instanceof Error&&Object.assign(y,{op:E}),y}w(E);return}throw Error(g)}L(process.argv.slice(2)).catch(e=>{e.op&&process.env.FOURO2_TRACE==="1"&&console.error(e.op),console.error(e.code==="EEXIST"?"File exists. Choose a new name.":e.code==="ERR_MODULE_NOT_FOUND"?"Save tools/local.mjs beside setup.mjs.":e instanceof SyntaxError?"Invalid JSON":e.message),e.op&&process.env.FOURO2_TRACE!=="1"&&console.error("Operation "+e.op),process.exitCode=1});
