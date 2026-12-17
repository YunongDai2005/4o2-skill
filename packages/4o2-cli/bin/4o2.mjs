#!/usr/bin/env node
import{readFile as j,writeFile as A}from"node:fs/promises";import{spawnSync as D}from"node:child_process";import{Readable as N}from"node:stream";import{pipeline as C}from"node:stream/promises";function k(){return Date.now()+"."+crypto.randomUUID()}function _(t,e){let o=new URL(t);if(!/^[a-z][a-z0-9_-]{0,47}$/.test(e)||o.origin!==t||!/^https:\/\/|^http:\/\/(127\.0\.0\.1|\[::1\]|localhost)(:|$)/.test(t))throw Error("Invalid target");return t+"/v2/"}async function v(t,e,o,r,{base:a="https://4o2.org",token:n,signal:d,op:s,channel:i,mode:c,type:l,credit:f}){let u={};n&&(u.Authorization="Bearer "+n),l&&(u["Content-Type"]=l),o==="POST"&&(s??=k()),s&&(u["Idempotency-Key"]=s),i&&(u["X-4O2-Channel"]=i),c&&(u["X-4O2-Mode"]=c),f!==void 0&&(u["X-4O2-Credit"]=String(f));let h={method:o,headers:u,body:r,signal:d,duplex:"half",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"},w=await fetch(_(a,e)+t+"/"+e,h).catch(p=>{throw s&&p instanceof Error&&Object.assign(p,{op:s}),p});if(!w.ok)throw await w.body?.cancel(),Object.assign(Error("4O2 "+w.status),{status:w.status,op:s});return t==="invoke"?w:w.json()}var m=(t,e,o={})=>v("invoke",t,"POST",e,o),b=(t,e,o)=>v("receipt",t,"GET",null,{...o,op:e});async function x(t,e){let o=t.headers.get("content-type")?.startsWith("application/x-ndjson"),r="",a="",n="",d=!1,s=0;function i(l){if(d)throw Error("Invalid stream");if(!o&&l.trim()==="[DONE]"){d=!0;return}let f=JSON.parse(l);if(f.error)throw Error("Invalid stream");let u=f.choices?.[0],h=o?f.message?.content:u?.delta?.content;if(typeof h=="string"&&h&&(n+=h,e?.(h)),(o?f.done_reason:u?.finish_reason)==="length")throw Error("Truncated");o&&f.done===!0&&(d=!0)}function c(l){o?l.trim()&&i(l):l.startsWith("data:")?a+=l.slice(5)+`
`:!l&&a&&(i(a),a="")}if(await t.body?.pipeThrough(new TextDecoderStream("utf-8",{fatal:!0})).pipeTo(new WritableStream({write(l){if((s+=l.length)>1048576)throw Error("Invalid stream");r+=l;let f=r.split(/\r\n|\r|\n/);r=f.pop()??"",l.endsWith("\r")&&(r=f.pop()+"\r");for(let u of f)c(u)}})),c(r.trimEnd()),c(""),!d||!n.trim())throw Error("Incomplete text stream");return n}async function T(t,e,{onText:o,send:r=m,name:a="text",...n}={}){let d=await r(a,JSON.stringify([t,e]),{...n,type:"application/json"}),s=d.headers.get("x-4o2-operation");try{return{outputText:await x(d,o),op:s}}catch(i){throw s&&i instanceof Error&&Object.assign(i,{op:s}),i}}var I=t=>Uint8Array.from(atob(t.replaceAll("-","+").replaceAll("_","/")),e=>e.charCodeAt(0));function U(t){let e=t;if(typeof e=="string"&&e.startsWith("4o2drive2_")&&(e=JSON.parse(new TextDecoder().decode(I(e.slice(10))))),typeof e=="string"||e?.protocol!=="4o2-drive.v2"||!/^drv_tok_[\w-]{43}$/.test(e.token))throw new Error("Invalid pairing");return e}function R(t,e="http"){let{token:o,httpLoopbackUrl:r,httpsUrl:a}=U(t),n=e==="http"?r:a;if(!n||(e==="http"?!/^http:\/\/(127\.0\.0\.1|\[::1\]):\d+$/.test(n):e!=="https"||!n?.startsWith("https://")))throw new Error("Invalid Drive origin");return(d,s,{type:i,signal:c}={})=>m(d,s,{base:n,token:o,type:i,signal:c,op:""})}var g=`4O2 \xB7 V2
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
FOURO2_TRACE=1 prints an operation ID on stderr, even before admission.`;async function F(t,e,{type:o,signal:r}={}){let{FOURO2_DRIVE_BIN:a="4o2-drive",FOURO2_STATE_DIR:n}=process.env,s=D(a,n?["ticket","--state-dir",n]:["ticket"],{encoding:"utf8",timeout:5e3,stdio:["ignore","pipe","ignore"]});if(s.status!==0)throw Error("Check 4o2-drive help ticket and start 4o2-drive serve.");let i=JSON.parse(s.stdout);if(t!==i.name||!/^http:\/\/(127\.0\.0\.1|\[::1\]):\d+$/.test(i.base))throw Error("Check the Drive operation and loopback address.");let c=await fetch(i.base+"/v2/proof",{method:"POST",body:Buffer.from(i.token.slice(4),"base64url").subarray(0,19),signal:r,redirect:"error"});if(!c.ok||Buffer.from(await c.arrayBuffer()).toString("base64url")!==i.answer)throw Error("Drive changed");return m(t,e,{base:i.base,token:i.token,signal:r,type:o,op:""})}async function S(){let t=[],e=0;for await(let o of process.stdin){if((e+=o.length)>65536)throw Error("Text input exceeds 64 KiB");t.push(o)}return new TextDecoder("utf-8",{fatal:!0}).decode(Buffer.concat(t))}async function L(t){if(process.env.FOURO2_LOCAL!==void 0)throw Error("Choose one destination. Unset FOURO2_LOCAL and use --direct engine.json.");let e;if(t[0]==="--direct"){if(!t[1])throw Error(g);e=t[1],t=t.slice(2)}let o=t[0]==="--local",[r,a,n,...d]=o?t.slice(1):t;if((o||e)&&r!=="ask"&&r!=="invoke")throw Error(g);if(!r||r==="--help")return console.log(g);if(r==="--version")return console.log("2.0.1");if(n===void 0&&["studio","eject","init"].includes(r)){let p=r==="studio",O=r==="eject",E=a||(p?"service.mjs":O?"worker.mjs":"4o2.html");return await A(E,p?`const base = "https://4o2.org"
const task = "Give this field observation a short title."

function E(){return Date.now()+"."+crypto.randomUUID()}function y(t,n){let r=new URL(t);if(!/^[a-z][a-z0-9_-]{0,47}$/.test(n)||r.origin!==t||!/^https:\\/\\/|^http:\\/\\/(127\\.0\\.0\\.1|\\[::1\\]|localhost)(:|$)/.test(t))throw Error("Invalid target");return t+"/v2/"}async function O(t,n,r,s,{base:l="https://4o2.org",token:p,signal:c,op:o,channel:f,mode:u,type:e,credit:i}){let a={};p&&(a.Authorization="Bearer "+p),e&&(a["Content-Type"]=e),r==="POST"&&(o??=E()),o&&(a["Idempotency-Key"]=o),f&&(a["X-4O2-Channel"]=f),u&&(a["X-4O2-Mode"]=u),i!==void 0&&(a["X-4O2-Credit"]=String(i));let h={method:r,headers:a,body:s,signal:c,duplex:"half",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"},d=await fetch(y(l,n)+t+"/"+n,h).catch(m=>{throw o&&m instanceof Error&&Object.assign(m,{op:o}),m});if(!d.ok)throw await d.body?.cancel(),Object.assign(Error("4O2 "+d.status),{status:d.status,op:o});return t==="invoke"?d:d.json()}var w=(t,n,r={})=>O("invoke",t,"POST",n,r);async function x(t,n){let r=t.headers.get("content-type")?.startsWith("application/x-ndjson"),s="",l="",p="",c=!1,o=0;function f(e){if(c)throw Error("Invalid stream");if(!r&&e.trim()==="[DONE]"){c=!0;return}let i=JSON.parse(e);if(i.error)throw Error("Invalid stream");let a=i.choices?.[0],h=r?i.message?.content:a?.delta?.content;if(typeof h=="string"&&h&&(p+=h,n?.(h)),(r?i.done_reason:a?.finish_reason)==="length")throw Error("Truncated");r&&i.done===!0&&(c=!0)}function u(e){r?e.trim()&&f(e):e.startsWith("data:")?l+=e.slice(5)+\`
\`:!e&&l&&(f(l),l="")}if(await t.body?.pipeThrough(new TextDecoderStream("utf-8",{fatal:!0})).pipeTo(new WritableStream({write(e){if((o+=e.length)>1048576)throw Error("Invalid stream");s+=e;let i=s.split(/\\r\\n|\\r|\\n/);s=i.pop()??"",e.endsWith("\\r")&&(s=i.pop()+"\\r");for(let a of i)u(a)}})),u(s.trimEnd()),u(""),!c||!p.trim())throw Error("Incomplete text stream");return p}async function g(t,n,{onText:r,send:s=w,name:l="text",...p}={}){let c=await s(l,JSON.stringify([t,n]),{...p,type:"application/json"}),o=c.headers.get("x-4o2-operation");try{return{outputText:await x(c,r),op:o}}catch(f){throw o&&f instanceof Error&&Object.assign(f,{op:o}),f}}function D(t,{signal:n,onText:r}={}){return g(task,t,{base,signal:n,onText:r})}export{D as title};
`:O?`// V2 text Worker. Put your own access and spend limits in front of this route.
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
<script>(()=>{function E(){return Date.now()+"."+crypto.randomUUID()}function O(r,a){let e=new URL(r);if(!/^[a-z][a-z0-9_-]{0,47}$/.test(a)||e.origin!==r||!/^https:\\/\\/|^http:\\/\\/(127\\.0\\.0\\.1|\\[::1\\]|localhost)(:|$)/.test(r))throw Error("Invalid target");return r+"/v2/"}async function y(r,a,e,s,{base:l="https://4o2.org",token:p,signal:c,op:n,channel:f,mode:u,type:t,credit:o}){let i={};p&&(i.Authorization="Bearer "+p),t&&(i["Content-Type"]=t),e==="POST"&&(n??=E()),n&&(i["Idempotency-Key"]=n),f&&(i["X-4O2-Channel"]=f),u&&(i["X-4O2-Mode"]=u),o!==void 0&&(i["X-4O2-Credit"]=String(o));let h={method:e,headers:i,body:s,signal:c,duplex:"half",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"},d=await fetch(O(l,a)+r+"/"+a,h).catch(m=>{throw n&&m instanceof Error&&Object.assign(m,{op:n}),m});if(!d.ok)throw await d.body?.cancel(),Object.assign(Error("4O2 "+d.status),{status:d.status,op:n});return r==="invoke"?d:d.json()}var w=(r,a,e={})=>y("invoke",r,"POST",a,e);async function g(r,a){let e=r.headers.get("content-type")?.startsWith("application/x-ndjson"),s="",l="",p="",c=!1,n=0;function f(t){if(c)throw Error("Invalid stream");if(!e&&t.trim()==="[DONE]"){c=!0;return}let o=JSON.parse(t);if(o.error)throw Error("Invalid stream");let i=o.choices?.[0],h=e?o.message?.content:i?.delta?.content;if(typeof h=="string"&&h&&(p+=h,a?.(h)),(e?o.done_reason:i?.finish_reason)==="length")throw Error("Truncated");e&&o.done===!0&&(c=!0)}function u(t){e?t.trim()&&f(t):t.startsWith("data:")?l+=t.slice(5)+\`
\`:!t&&l&&(f(l),l="")}if(await r.body?.pipeThrough(new TextDecoderStream("utf-8",{fatal:!0})).pipeTo(new WritableStream({write(t){if((n+=t.length)>1048576)throw Error("Invalid stream");s+=t;let o=s.split(/\\r\\n|\\r|\\n/);s=o.pop()??"",t.endsWith("\\r")&&(s=o.pop()+"\\r");for(let i of o)u(i)}})),u(s.trimEnd()),u(""),!c||!p.trim())throw Error("Incomplete text stream");return p}async function x(r,a,{onText:e,send:s=w,name:l="text",...p}={}){let c=await s(l,JSON.stringify([r,a]),{...p,type:"application/json"}),n=c.headers.get("x-4o2-operation");try{return{outputText:await g(c,e),op:n}}catch(f){throw n&&f instanceof Error&&Object.assign(f,{op:n}),f}}globalThis.O4O2={ask:x};})();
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
  if (bytes>16384) return result.value=bytes+" / 16384 UTF-8 bytes. Shorten the note.";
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
`,{flag:"wx"}),console.log("Saved "+E+(O?". Set API_KEY, MODEL, UPSTREAM and APP_ORIGIN (no trailing slash) on your host.":p?". Remove client keys, Vite key injection and the Google browser SDK. Rotate any exposed key.":""))}if(!a||d.length)throw Error(g);let{FOURO2_BASE:s,FOURO2_TOKEN:i,FOURO2_DRIVE:c,FOURO2_TRACE:l}=process.env;if(e!==void 0){if(!e||o||c||s||i)throw Error("Choose one destination");let{direct:p}=await import("./local.mjs");return p(e,r,a,n,S)}if(o&&c||(c||o)&&(s||i||r==="receipt"))throw Error("Choose one destination");let f=o?F:c?R(JSON.parse(await j(c,"utf8"))):m,u=r==="ask"?n??await S():"",h={base:s,token:i,signal:AbortSignal.timeout(12e4),op:k()};if(r==="receipt"&&n)return console.log(JSON.stringify(await b(a,n,h)));let w=p=>{p&&l==="1"&&console.error(p)};if(r==="ask"){let{op:p}=await T(a,u,{...h,send:f,onText:O=>process.stdout.write(O)});return w(p),process.stdout.write(`
`)}if(r==="invoke"&&!n){let p=N.toWeb(process.stdin,{strategy:{highWaterMark:1}}),O=await f(a,p,h),E=O.headers.get("x-4o2-operation");if(O.body)try{await C(O.body,process.stdout)}catch(y){throw E&&y instanceof Error&&Object.assign(y,{op:E}),y}w(E);return}throw Error(g)}L(process.argv.slice(2)).catch(t=>{t.op&&process.env.FOURO2_TRACE==="1"&&console.error(t.op),console.error(t.code==="EEXIST"?"File exists. Choose a new name.":t.code==="ERR_MODULE_NOT_FOUND"?"Save tools/local.mjs beside setup.mjs.":t instanceof SyntaxError?"Invalid JSON":t.message),t.op&&process.env.FOURO2_TRACE!=="1"&&console.error("Operation "+t.op),process.exitCode=1});
