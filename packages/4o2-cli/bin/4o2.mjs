#!/usr/bin/env node
import{readFile as V,writeFile as X}from"node:fs/promises";import{spawnSync as q}from"node:child_process";import{Readable as H}from"node:stream";import{pipeline as Y}from"node:stream/promises";function _(){return Date.now()+"."+crypto.randomUUID()}function D(e,t){throw t&&e instanceof Error&&(e.op=t),e}async function C(e,t,o,n,{base:s="https://4o2.org",token:i,signal:d,op:c,channel:a,mode:l,type:r,credit:u}){if(!/^[a-z][a-z0-9_-]{0,47}$/.test(t)||new URL(s).origin!==s||!/^https:|^http:\/\/(127\.0\.0\.1|\[::1\]|localhost)(:|$)/.test(s))throw Error("Invalid");o==="POST"&&(c??=_());let f={};i&&(f.Authorization="Bearer "+i),r&&(f["Content-Type"]=r),c&&(f["Idempotency-Key"]=c),a&&(f["X-4O2-Channel"]=a),l&&(f["X-4O2-Mode"]=l),u!==void 0&&(f["X-4O2-Credit"]=""+u);let p=await fetch(s+"/v2/"+e+"/"+t,{method:o,headers:f,body:n,signal:d,duplex:"half",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"}).catch(m=>D(m,c));if(!p.ok)throw await p.body?.cancel(),Object.assign(Error("4O2 "+p.status),{status:p.status,op:c});return e==="invoke"?p:p.json()}var k=(e,t,o={})=>C("invoke",e,"POST",t,o),U=(e,t,o)=>C("receipt",e,"GET",null,{...o,op:t});async function L(e,t){let o=e.headers.get("content-type")?.startsWith("application/x-ndjson"),n="",s="",i="",d=!1,c=0,a=new TextDecoder(void 0,{fatal:!0});function l(r){if(o){if(!r.trim())return}else{if(r.startsWith("data:")&&(s+=r.slice(5)+`
`),r||!s)return;r=s,s=""}if(d)throw Error("Invalid stream");if(!o&&r.trim()==="[DONE]"){d=!0;return}let u=JSON.parse(r),f=u.choices?.[0],p=o?u.message?.content:f?.delta?.content;if(u.error)throw Error("Invalid stream");if(p&&typeof p=="string"&&(i+=p,t?.(p)),(o?u.done_reason:f?.finish_reason)==="length")throw Error("Truncated");o&&u.done===!0&&(d=!0)}if(await e.body?.pipeTo(new WritableStream({write(r){if((c+=r.byteLength)>2097152)throw Error("Invalid stream");let u=(n+a.decode(r,{stream:!0})).split(/\r\n|\r(?!$)|\n/);n=u.pop(),u.forEach(l)}})),l((n+a.decode()).trimEnd()),l(""),!d||!i.trim())throw Error("Incomplete text stream");return i}async function T(e,t,{tier:o,mode:n="",style:s,cache:i,...d}={}){if(![void 0,512,1024,2048,4096,5120].includes(o))throw RangeError();let c=JSON.stringify(o?[e,t,o]:[e,t]);if(s&&(n+="/"+s),i&&!Object.keys(d).length){let m=n+c;return i.get(m)??i.set(m,T(e,t,{mode:n,tier:o}).finally(()=>i.delete(m))).get(m)}let{send:a,name:l="text",onText:r,...u}={send:k,...d},f=await a(l,c,{...u,mode:n,type:"application/json"}),p=f.headers.get("x-4o2-operation");return{outputText:await L(f,r).catch(m=>D(m,p)),op:p}}T.defaults={tier:2048,mode:"",style:"",cache:!1};import{createHash as W}from"node:crypto";import{open as G}from"node:fs/promises";async function z(e,t){let[o,n,s,i,d]=e;if(!o||!(e.length===1||n==="--sha256"&&s&&(e.length===3||e.length===5&&i==="--base"&&d)))throw Error("verify FILE [--sha256 DIGEST [--base ORIGIN]]");let c=await G(o,"r"),a;try{let w=await c.stat();if(!w.isFile()||w.size>131072)throw Error("Invalid task file");a=Buffer.alloc(w.size+1);let{bytesRead:g}=await c.read(a);if(g!==w.size)throw Error("Task file changed");a=a.subarray(0,g)}finally{await c.close()}let l=W("sha256").update(a).digest("hex");if(s!==void 0&&s!==l)throw Error("Task digest differs");let r=JSON.parse(new TextDecoder("utf-8",{fatal:!0}).decode(a));if(!r||Object.keys(r).sort().join()!=="fallback,input,maxInputBytes,maxOutputBytes,reply,task,tier"||[r.task,r.input,r.reply].some(w=>typeof w!="string"||!w.trim()||!w.isWellFormed())||![512,1024,2048,4096,5120].includes(r.tier)||r.fallback!=="keep-input"||!Number.isSafeInteger(r.maxInputBytes)||r.maxInputBytes>65536||!Number.isSafeInteger(r.maxOutputBytes)||r.maxOutputBytes>2097152||Buffer.byteLength(r.reply)>r.maxOutputBytes)throw Error("Invalid task vector");let{task:u,input:f,tier:p,reply:m}=r,I=JSON.stringify([u,f,p]),h=Buffer.byteLength(I);if(h>r.maxInputBytes)throw Error("Task input exceeds bound");async function y(w){let g=0,b=!0,x=f,R="refused";try{let v=await T(u,f,{mode:t,tier:p,base:d??"",signal:AbortSignal.timeout(12e4),send(F,j,A){if(++g!==1||F!=="text"||j!==I||A?.type!=="application/json")throw b=!1,Error("Unexpected request");return w(F,j,A)}});Buffer.byteLength(v.outputText)<=r.maxOutputBytes?(x=v.outputText,R="complete"):R="oversized"}catch(v){v instanceof Error&&["Truncated","Incomplete text stream"].includes(v.message)&&(R=v.message)}if(!b||g!==1)throw Error("Task request differs");return{output:x,reason:R}}let E="data: "+JSON.stringify({choices:[{delta:{content:m}}]})+`

`,O=`data: [DONE]

`,M=`data: {"choices":[{"finish_reason":"length"}]}

`;for(let[w,g]of[[E+O,"complete"],[E+M+O,"Truncated"],[E,"Incomplete text stream"],["","refused"]]){let b=await y(async()=>{if(!w)throw Error("Unavailable");return new Response(w)});if(b.reason!==g||b.output!==(g==="complete"?m:f))throw Error("Task replay failed")}let B={sha256:l,tier:p,inputBytes:h,offline:"passed",fallback:r.fallback};if(!d)return B;let N=await y(async(w,g,b)=>{let x=await k(w,g,b);if(x.status!==200||!/^text\/event-stream(?:;|$)/i.test(x.headers.get("content-type")||""))throw await x.body?.cancel(),Error("Invalid SSE");return x});if(N.reason!=="complete")throw Error("Live check failed. Kept input. Do not retry automatically.");return{...B,live:"passed",outputBytes:Buffer.byteLength(N.output)}}var $=e=>Uint8Array.from(atob(e.replaceAll("-","+").replaceAll("_","/")),t=>t.charCodeAt(0));function K(e){let t=e;if(typeof t=="string"&&t.startsWith("4o2drive2_")&&(t=JSON.parse(new TextDecoder().decode($(t.slice(10))))),typeof t=="string"||t?.protocol!=="4o2-drive.v2"||!/^drv_tok_[\w-]{43}$/.test(t.token))throw new Error("Invalid pairing");return t}function J(e,t="http"){let{token:o,httpLoopbackUrl:n,httpsUrl:s}=K(e),i=t==="http"?n:s;if(!i||(t==="http"?!/^http:\/\/(127\.0\.0\.1|\[::1\]):\d+$/.test(i):t!=="https"||!i?.startsWith("https://")))throw new Error("Invalid Drive origin");return(d,c,{type:a,signal:l}={})=>k(d,c,{base:i,token:o,type:a,signal:l,op:""})}var S=`4O2 \xB7 V2
  4o2 ask "Summarize" "High tide."
  4o2 ask "Summarize" < input.txt
  4o2 --direct engine.json ask "Summarize" < input.txt
  4o2 --local ask "Summarize" < input.txt
  4o2 invoke bytes < input.bin > output.bin
  4o2 receipt NAME OPERATION
Optional
  4o2 init [file.html]
  4o2 studio [service.mjs]
  4o2 eject [worker.mjs]
  4o2 verify FILE [--sha256 DIGEST [--base ORIGIN]]
Public text only. Ages 13\u201317 need guardian consent and FOURO2_MODE=restricted.
https://4o2.org/terms \xB7 https://4o2.org/docs#terminal`;async function Q(e,t,{type:o,signal:n}={}){let{FOURO2_DRIVE_BIN:s="4o2-drive",FOURO2_STATE_DIR:i}=process.env,c=q(s,i?["ticket","--state-dir",i]:["ticket"],{encoding:"utf8",timeout:5e3,stdio:["ignore","pipe","ignore"]});if(c.status!==0)throw Error("Check 4o2-drive help ticket and start 4o2-drive serve.");let a=JSON.parse(c.stdout);if(e!==a.name||!/^http:\/\/(127\.0\.0\.1|\[::1\]):\d+$/.test(a.base))throw Error("Check the Drive operation and loopback address.");let l=await fetch(a.base+"/v2/proof",{method:"POST",body:Buffer.from(a.token.slice(4),"base64url").subarray(0,19),signal:n,redirect:"error"});if(!l.ok||Buffer.from(await l.arrayBuffer()).toString("base64url")!==a.answer)throw Error("Drive changed");return k(e,t,{base:a.base,token:a.token,signal:n,type:o,op:""})}async function P(){let e=[],t=0;for await(let o of process.stdin){if((t+=o.length)>65536)throw Error("Text input exceeds 64 KiB");e.push(o)}return new TextDecoder("utf-8",{fatal:!0}).decode(Buffer.concat(e))}async function Z(e){if(process.env.FOURO2_LOCAL!==void 0)throw Error("Choose one destination. Unset FOURO2_LOCAL and use --direct engine.json.");let t;if(e[0]==="--direct"){if(!e[1])throw Error(S);t=e[1],e=e.slice(2)}let o=e[0]==="--local",[n,s,i,...d]=o?e.slice(1):e;if((o||t)&&n!=="ask"&&n!=="invoke")throw Error(S);if(!n||n==="--help")return console.log(S);if(n==="--version")return console.log("2.0.4");let c=process.env.FOURO2_MODE;if(c!==void 0&&(c!=="restricted"||t||o||process.env.FOURO2_DRIVE||n==="eject"||n==="invoke"&&s!=="text"))throw Error("Check FOURO2_MODE");if(i===void 0&&["studio","eject","init"].includes(n)){let h=n==="studio",y=n==="eject",E=s||(h?"service.mjs":y?"worker.mjs":"4o2.html"),O=h?`const base = "https://4o2.org"
const mode = ""
const task = "Give this field observation a short title."

function y(){return Date.now()+"."+crypto.randomUUID()}function x(t,r){throw r&&t instanceof Error&&(t.op=r),t}async function g(t,r,e,f,{base:o="https://4o2.org",token:s,signal:l,op:d,channel:h,mode:p,type:n,credit:a}){if(!/^[a-z][a-z0-9_-]{0,47}$/.test(r)||new URL(o).origin!==o||!/^https:|^http:\\/\\/(127\\.0\\.0\\.1|\\[::1\\]|localhost)(:|$)/.test(o))throw Error("Invalid");e==="POST"&&(d??=y());let c={};s&&(c.Authorization="Bearer "+s),n&&(c["Content-Type"]=n),d&&(c["Idempotency-Key"]=d),h&&(c["X-4O2-Channel"]=h),p&&(c["X-4O2-Mode"]=p),a!==void 0&&(c["X-4O2-Credit"]=""+a);let i=await fetch(o+"/v2/"+t+"/"+r,{method:e,headers:c,body:f,signal:l,duplex:"half",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"}).catch(u=>x(u,d));if(!i.ok)throw await i.body?.cancel(),Object.assign(Error("4O2 "+i.status),{status:i.status,op:d});return t==="invoke"?i:i.json()}var w=(t,r,e={})=>g("invoke",t,"POST",r,e);async function E(t,r){let e=t.headers.get("content-type")?.startsWith("application/x-ndjson"),f="",o="",s="",l=!1,d=0,h=new TextDecoder(void 0,{fatal:!0});function p(n){if(e){if(!n.trim())return}else{if(n.startsWith("data:")&&(o+=n.slice(5)+\`
\`),n||!o)return;n=o,o=""}if(l)throw Error("Invalid stream");if(!e&&n.trim()==="[DONE]"){l=!0;return}let a=JSON.parse(n),c=a.choices?.[0],i=e?a.message?.content:c?.delta?.content;if(a.error)throw Error("Invalid stream");if(i&&typeof i=="string"&&(s+=i,r?.(i)),(e?a.done_reason:c?.finish_reason)==="length")throw Error("Truncated");e&&a.done===!0&&(l=!0)}if(await t.body?.pipeTo(new WritableStream({write(n){if((d+=n.byteLength)>2097152)throw Error("Invalid stream");let a=(f+h.decode(n,{stream:!0})).split(/\\r\\n|\\r(?!$)|\\n/);f=a.pop(),a.forEach(p)}})),p((f+h.decode()).trimEnd()),p(""),!l||!s.trim())throw Error("Incomplete text stream");return s}async function m(t,r,{tier:e,mode:f="",style:o,cache:s,...l}={}){if(![void 0,512,1024,2048,4096,5120].includes(e))throw RangeError();let d=JSON.stringify(e?[t,r,e]:[t,r]);if(o&&(f+="/"+o),s&&!Object.keys(l).length){let u=f+d;return s.get(u)??s.set(u,m(t,r,{mode:f,tier:e}).finally(()=>s.delete(u))).get(u)}let{send:h,name:p="text",onText:n,...a}={send:w,...l},c=await h(p,d,{...a,mode:f,type:"application/json"}),i=c.headers.get("x-4o2-operation");return{outputText:await E(c,n).catch(u=>x(u,i)),op:i}}m.defaults={tier:2048,mode:"",style:"",cache:!1};function C(t,{signal:r,onText:e,tier:f,op:o,mode:s}={}){return m(task,t,{base,mode:mode||s,signal:r,onText:e,tier:f,op:o})}export{C as title};
`:y?`// Use a dedicated DB and separate access control. Origin is not authentication.
async function reserve(db, op, limit) {
  const results = await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS attempts(op TEXT PRIMARY KEY, day INTEGER NOT NULL) STRICT'),
    db.prepare('CREATE INDEX IF NOT EXISTS by_day ON attempts(day)'),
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
    'access-control-allow-headers': 'Content-Type, Idempotency-Key, X-4O2-Mode',
    'access-control-expose-headers': 'X-4O2-Operation',
    'cache-control': 'no-store'
  }
  const fail = status => new Response(null, { status, headers: cors })
  if (url.pathname !== '/v2/invoke/text' || url.search) return fail(404)
  if (!origin || (headers.has('origin') && headers.get('origin') !== origin) ||
      (!invitation && headers.has('authorization'))) return fail(403)
  if (method === 'OPTIONS') return fail(204)
  if (method !== 'POST') return fail(405)
  // Adult only. Style hints never change this provider's fixed settings.
  const mode = headers.get('x-4o2-mode')
  if (mode !== null && mode !== '/steady' && mode !== '/creative')
    return new Response('Unsupported mode on this adult-only host', { status: 400, headers: cors })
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
<html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width">
<title>Field notes \xB7 4O2 example</title>
<style>
body{max-width:36rem;margin:8vh auto;padding:1.25rem;background:#f8f6f1;color:#292724;font:16px/1.5 system-ui}
h1,textarea,output{font:1.3em/1.4 Georgia,serif}
h1{font-size:2.5em;letter-spacing:-.04em}
textarea,output{display:block;margin:.6rem 0;overflow-wrap:anywhere}
textarea{box-sizing:border-box;width:100%;background:none;color:inherit;border:0;border-bottom:1px solid #cdc6bf;field-sizing:content;min-height:2.4rem}
button{font:inherit;border:0;cursor:pointer;background:none;padding:0}
#go{color:#f8f6f1;background:#292724;padding:.6em 1.2em}
a,#scope{white-space:nowrap;color:#514360;text-decoration:underline}
p{font-size:.9em;color:#655f5b}
</style>
<h1>Field notes</h1>
<label>Note<textarea id=note rows=1>The tide came in at noon.</textarea></label>
<button id=go>Give it a title</button>
<p>Sends to providers. <button id=scope>13\u201317 mode</button><span id=consent></span> \xB7 <a href=https://4o2.org/terms>Terms</a> \xB7 <a href=https://4o2.org/privacy>Privacy</a></p>
<output id=result></output>
<script>(()=>{function h(){return Date.now()+"."+crypto.randomUUID()}async function u(a,f){let r=a.headers.get("content-type")?.startsWith("application/x-ndjson"),s="",n="",i="",e=!1,w=0,l=new TextDecoder(void 0,{fatal:!0});function d(t){if(r){if(!t.trim())return}else{if(t.startsWith("data:")&&(n+=t.slice(5)+\`
\`),t||!n)return;t=n,n=""}if(e)throw Error("Invalid stream");if(!r&&t.trim()==="[DONE]"){e=!0;return}let o=JSON.parse(t),p=o.choices?.[0],c=r?o.message?.content:p?.delta?.content;if(o.error)throw Error("Invalid stream");if(c&&typeof c=="string"&&(i+=c,f?.(c)),(r?o.done_reason:p?.finish_reason)==="length")throw Error("Truncated");r&&o.done===!0&&(e=!0)}if(await a.body?.pipeTo(new WritableStream({write(t){if((w+=t.byteLength)>2097152)throw Error("Invalid stream");let o=(s+l.decode(t,{stream:!0})).split(/\\r\\n|\\r(?!$)|\\n/);s=o.pop(),o.forEach(d)}})),d((s+l.decode()).trimEnd()),d(""),!e||!i.trim())throw Error("Incomplete text stream");return i}globalThis.O4O2={async ask(a,f,{mode:r,signal:s,onText:n}){let i={"Content-Type":"application/json","Idempotency-Key":h()};r&&(i["X-4O2-Mode"]=r);let e=await fetch("https://4o2.org/v2/invoke/text",{method:"POST",headers:i,signal:s,body:JSON.stringify([a,f]),credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"});if(!e.ok)throw await e.body?.cancel(),e;return{outputText:await u(e,n)}}};})();
</script><script>(()=>{var s="4o2:restricted",l,r,e;function n(){try{e=scope.disabled||(r??localStorage[s])?"restricted":""}catch{e="restricted"}scope.ariaPressed=!!e,consent.textContent=e?" \\xB7 Guardian consent required":"",scope.textContent="13\\u201317 mode"+(e?" on":"")}function i(){l?.abort(),result.value="",go.disabled=!1}n();onpageshow=onstorage=()=>{let t=e;n(),t!==e&&i()};note.oninput=onpagehide=i;scope.onclick=()=>{i();try{e?delete localStorage[s]:localStorage[s]=1,r=void 0}catch{r=!e,result.value="Tab only"}n()};go.onclick=async()=>{n();let t=note.value,c="Write a short title.";if(!t.trim())return note.focus();if(new Blob([JSON.stringify([c,t])]).size>65536)return result.value="Limit: 65536 UTF-8 bytes";l=new AbortController;let{signal:o}=l;go.disabled=!0,result.value="";try{await O4O2.ask(c,t,{signal:o,mode:e,onText:a=>{o.aborted||(result.value+=a)}})}catch(a){o.aborted||(result.value=a.status===429?"Busy":a.message==="Truncated"?"Truncated":"Title unavailable")}finally{o.aborted||(go.disabled=!1)}};})();
</script></html>`;return c&&(O=h?O.replace('const mode = ""','const mode = "restricted"'):O.replace("id=scope","id=scope disabled")),await X(E,O,{flag:"wx"}),console.log("Saved "+E+(y?". Bind DB, API_KEY, MODEL, UPSTREAM and APP_ORIGIN.":h?". Remove browser keys and rotate exposed keys.":""))}if(n==="verify")return console.log(JSON.stringify(await z(e.slice(1),c)));if(!s||d.length)throw Error(S);let{FOURO2_BASE:a,FOURO2_TOKEN:l,FOURO2_DRIVE:r,FOURO2_TRACE:u}=process.env;if(t!==void 0){if(!t||o||r||a||l)throw Error("Choose one destination");let{direct:h}=await import("./local.mjs");return h(t,n,s,i,P)}if(o&&r||(r||o)&&(a||l||n==="receipt"))throw Error("Choose one destination");let f=o?Q:r?J(JSON.parse(await V(r,"utf8"))):k,p=n==="ask"?i??await P():"",m={mode:c,base:a,token:l,signal:AbortSignal.timeout(12e4),op:_()};if(n==="receipt"&&i)return console.log(JSON.stringify(await U(s,i,m)));let I=h=>{h&&u==="1"&&console.error(h)};if(n==="ask"){let{op:h}=await T(s,p,{...m,send:f,onText:y=>process.stdout.write(y)});return I(h),process.stdout.write(`
`)}if(n==="invoke"&&!i){let h=H.toWeb(process.stdin,{strategy:{highWaterMark:1}}),y=await f(s,h,m),E=y.headers.get("x-4o2-operation");if(y.body)try{await Y(y.body,process.stdout)}catch(O){throw E&&O instanceof Error&&Object.assign(O,{op:E}),O}I(E);return}throw Error(S)}Z(process.argv.slice(2)).catch(e=>{e.op&&process.env.FOURO2_TRACE==="1"&&console.error(e.op),console.error(e.code==="EEXIST"?"File exists. Choose a new name.":e.code==="ERR_MODULE_NOT_FOUND"?"Save tools/local.mjs beside setup.mjs.":e instanceof SyntaxError?"Invalid JSON":e.message),e.op&&process.env.FOURO2_TRACE!=="1"&&console.error("Operation "+e.op),process.exitCode=1});
