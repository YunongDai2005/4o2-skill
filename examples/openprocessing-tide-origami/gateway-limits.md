# 4O2 limits for OpenProcessing

These are code defaults from the [gateway checkout at 44b88a6](https://github.com/YunongDai2005/4o2/tree/44b88a6/workers). Production reported policy version 15 at the time of the review. The public endpoints expose the version and available supply, and the active overrides require operator access to verify. Budget figures in this sheet describe the code, rather than a reservation for any one sketch.

## URL-free sketch

A sketch registered without a URL stays on cyclic shared supply (OpenCode Go and Groq provider types in this checkout). It cannot fall through to a metered shared account. With the default cyclic exemption, these runs skip app minute and day enforcement and weighted grant hourly/burst limits. The grant concurrency ceiling and upstream account limits still apply. There is no fixed requests-per-hour or requests-per-day allowance for a URL-free sketch.

| Scope | Code-verified default |
| --- | --- |
| Inference per IP | No separate per-IP request count in the inference route. IP-derived counters apply to first-time device grant minting. |
| First-time device keys | **20 per rolling hour per IPv4 address or IPv6 /64**, across apps, when Cloudflare provides a usable address. Hosting networks also have **200 per rolling hour per ASN**. Renewing a known key on the same or a different app does not count as a new key. A hosting-network grant is revoked on its fifth distinct hosting network bucket within 60 seconds. Mint throttling returns **429** with **Retry-After: 3600**. |
| Silent device session | **24 hours**, or **7 days** for a grant with verified Turnstile. **32 concurrent runs per grant** by default, including cyclic supply. |
| Shared upstream account | Rolling minute RPM comes from the individual account's configuration. Public pool concurrency is the lower of that account's ceiling and **16** by default. The rolling five-minute public-pool burst ceiling per account is **25% of its five-hour unit budget**, rounded down. Its configured windows and available capacity also apply. |
| Busy shared pool | The gateway can queue for up to **2,500 ms**, with up to **3** queue retries. Default exhausted-supply response is **429** with a **60-second** retry hint. Other 429s may report a calculated wait or omit the hint. Honor the hint and keep a local result. The SDK may retry a run once when the hint is 1–3 seconds. |

Shared Wi-Fi can hit the device mint ceiling during a workshop. A sketch fork that retains the same public task ID uses the same application and shared supply. A separately registered task under a different app has a separate app budget when that policy is enforced. Different tasks under one app share its budget.

## Thresholds for routes subject to app and grant enforcement

| Scope | Code-verified default |
| --- | --- |
| New app | **60 requests per rolling minute** and **250,000 usage units per UTC day**. |
| Standard app | **180 requests per rolling minute** and **1,500,000 usage units per UTC day**. During the first **7 days** the ceiling is **250,000 units/day**. |
| App admission | Defaults to observe-only. It enforces the above thresholds only in enforcement mode with app admission configured accordingly. Crowd scaling, when enabled for URL-bound apps, sets rolling RPM to **min(1,200, 60 + 12 × active app subjects)** and retains the daily budget. URL-free apps do not contribute a subject for crowd scaling. |
| Non-exempt grants | **60,000 weighted units per rolling hour** is a soft threshold. The **60,000-unit** burst bucket refills at **50 weighted units/sec** and signals step-down when depleted. **600,000 weighted units per rolling hour** is the hard limit in the default runtime mode. The runtime path tracks grant daily usage and applies daily admission at the app level when enabled. |

Usage units are token-based. Admission estimates use **ceil(UTF-8 bytes / 3.5)** for text, **2,048 units** per image, and **1.2×** headroom on the estimated input plus allowed output. Settlement uses reported usage and counts cached input at **25%** by default. Weighted grant units also depend on model cost.

## Request sizes

- `/v1/run` request body **4,016,384 bytes** by default. The input envelope is **2,000,000 bytes**, with separate decoded image limits of **2 images × 1,000,000 bytes** and **2,048 bytes per HTTPS image URL**. The body limit also applies to requests with base64 images.
- Gateway output **4,096 tokens maximum** by default. The lower of the task cap, requested cap, and gateway cap applies. The starter task defaults to **1,024** and this sketch requests at most **512**. The cross-origin device-grant JSON reader caps its request body at **16 KiB**.

## OpenProcessing runtime

- For a URL-free task, device grant and inference use the actual frame's browser origin in CORS, including an HTTPS shared origin, a subdomain, or literal `Origin: null` from an opaque sandbox. The cross-origin preflight allows DPoP. The POST checks the specific app resolved from the task ID.
- The frame needs script execution, network access to `https://4o2.org`, and secure-context Web Crypto. Where IndexedDB is blocked, the SDK holds the grant in memory. A reload may mint a new key and count toward the network limit.
- With URL binding, the gateway matches an origin (scheme, host, port). Two sketch URLs on the same host are the same origin, even if their paths differ. OpenProcessing has no special sandbox origin mapping in this checkout. If the URL's host differs from the actual frame host or the frame is opaque, keep URL-free setup for this example. Passkey and cross-device save are unavailable to URL-free tasks.
- The gateway regression test covers the shared host, a representative subdomain, and literal `null` using a mocked cyclic provider. A local Chromium test also used the real SDK with mocked inference in both a cross-origin frame and an opaque sandbox. OpenProcessing's oEmbed response points to an outer iframe on `openprocessing.org`. The embed itself returned a browser challenge, which prevented confirmation of the inner sketch's origin and CSP. [Public oEmbed response](https://openprocessing.org/api/oembed/?url=https%3A%2F%2Fopenprocessing.org%2Fsketch%2F414352&format=json)

Sources: [gateway defaults](https://github.com/YunongDai2005/4o2/blob/44b88a6/workers/contracts/default-policies.ts) · [app metering](https://github.com/YunongDai2005/4o2/blob/44b88a6/workers/gateway/slot-guard.ts) · [routing](https://github.com/YunongDai2005/4o2/blob/44b88a6/workers/gateway/pipeline.ts) · [grant windows](https://github.com/YunongDai2005/4o2/blob/44b88a6/workers/do-ledger/grant-quota-do.ts) · [upstream windows](https://github.com/YunongDai2005/4o2/blob/44b88a6/workers/do-ledger/upstream-account-do.ts) · [device minting](https://github.com/YunongDai2005/4o2/blob/44b88a6/workers/api-routes/auth-connections.ts) · [CORS and bodies](https://github.com/YunongDai2005/4o2/blob/44b88a6/workers/edge-app/src/app.ts)
