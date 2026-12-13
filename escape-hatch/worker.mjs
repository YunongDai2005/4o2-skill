// MIT. The task file and provider settings belong to the operator.
const utf8 = new TextEncoder();
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonempty = value => typeof value === "string" && value.trim().length > 0;
const within = (value, max) => Number.isInteger(value) && value > 0 && value <= max;
const lineBreak = /[\r\n\v\f\u0085\u2028\u2029]/u;

class Problem extends Error {
  constructor(status, code, param = null) {
    super(code);
    this.status = status;
    this.param = param;
  }
}

function check(valid, status, code, param) {
  if (!valid) throw new Problem(status, code, param);
}

async function authorized(header, expected) {
  const token = /^Bearer ([^\s]+)$/i.exec(header ?? "")?.[1];
  if (!token) return false;
  // Compare fixed-size digests without stopping at the first unequal byte.
  const digest = async text => new Uint8Array(await crypto.subtle.digest("SHA-256", utf8.encode(text)));
  const [a, b] = await Promise.all([digest(token), digest(expected)]);
  if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(a, b);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

// Count the actual bytes even if Content-Length is absent or incorrect.
async function readJson(message, limit) {
  check(Number(message.headers.get("content-length")) <= limit, 413, "payload_too_large");
  const reader = message.body?.getReader();
  check(reader, 400, "invalid_json");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0, text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      size += value.byteLength;
      check(size <= limit, 413, "payload_too_large");
      text += decoder.decode(value, { stream: true });
    }
  } catch (error) {
    if (error instanceof Problem) throw error;
    throw new Problem(400, "invalid_json");
  } finally {
    reader.releaseLock();
  }
}

async function taskTable(env) {
  // Wrangler bundles the file. Node can also supply it on older Node 20 releases.
  const table = env.TASKS_JSON === undefined
    ? (await import("./tasks.example.json", { with: { type: "json" } })).default
    : JSON.parse(env.TASKS_JSON);
  check(isObject(table) && Object.keys(table).length, 500, "invalid_tasks");
  const tasks = new Map();
  for (const [id, task] of Object.entries(table)) {
    check(nonempty(id) && nonempty(task?.task) && within(task.maxInputBytes, 65536) &&
      within(task.maxTokens, 32768), 500, "invalid_tasks");
    if (task.labels === undefined) {
      tasks.set(id, task);
      continue;
    }
    check(Array.isArray(task.labels) && within(task.labels.length, 32), 500, "invalid_labels");
    const labels = new Set();
    let bytes = 0;
    for (const item of task.labels) {
      check(nonempty(item), 500, "invalid_labels");
      const label = item.trim();
      const length = utf8.encode(label).length;
      bytes += length;
      check(label.isWellFormed() && !lineBreak.test(label) && !labels.has(label) &&
        length <= 64 && bytes <= 1024, 500, "invalid_labels");
      labels.add(label);
    }
    tasks.set(id, { ...task, labels: [...labels] });
  }
  return tasks;
}

function normalizeLabel(raw, labels) {
  let text = raw.trim();
  if (lineBreak.test(text)) return null;
  if (labels.includes(text)) return text;
  for (const wrapper of ['"', "'", "`", "**"]) {
    if (text.startsWith(wrapper) && text.endsWith(wrapper)) {
      text = text.slice(wrapper.length, -wrapper.length).trim();
      break;
    }
  }
  if (text.endsWith(".") && !labels.some(label => label.endsWith("."))) text = text.slice(0, -1);
  if (labels.includes(text)) return text;
  const matches = labels.filter(label => label.toLowerCase() === text.toLowerCase());
  return matches.length === 1 ? matches[0] : null;
}

const sampling = { temperature: [0, 2], top_p: [0, 1], presence_penalty: [-2, 2], frequency_penalty: [-2, 2] };
const chatFields = ["model", "messages", "user", "stream", "stream_options", "store", "tools", "n",
  "max_tokens", "max_completion_tokens", ...Object.keys(sampling)];
const runFields = ["taskId", "input", "endUser", "operationId", "stream", "maxTokens"];
const only = (object, fields) => isObject(object) && Object.keys(object).every(key => fields.includes(key));

function dialogue(body, headers) {
  const supported = (condition, key) => check(condition, 400, "unsupported_parameter", key);
  const ignored = [];
  for (const [key, [min, max]] of Object.entries(sampling)) {
    if (body[key] == null) continue;
    supported(Number.isFinite(body[key]) && body[key] >= min && body[key] <= max, key);
    ignored.push(key);
  }
  if (ignored.length) headers.set("X-4O2-Ignored-Params", ignored.join(","));
  supported(body.n == null || body.n === 1, "n");
  supported(body.store == null || body.store === false, "store");
  supported(body.tools == null || (Array.isArray(body.tools) && !body.tools.length), "tools");
  supported(body.max_tokens == null || body.max_completion_tokens == null ||
    body.max_tokens === body.max_completion_tokens, "max_tokens");
  const options = body.stream_options;
  supported(options === undefined || (body.stream && only(options, ["include_usage"]) &&
    (options.include_usage === undefined || typeof options.include_usage === "boolean")), "stream_options");

  const { messages } = body;
  const valid = ok => check(ok, 400, "invalid_messages", "messages");
  valid(Array.isArray(messages) && within(messages.length, 24) && messages.at(-1)?.role === "user");
  return messages.map(message => {
    valid(only(message, ["role", "content", "name"]) && ["user", "assistant"].includes(message.role));
    valid(message.name === undefined || (typeof message.name === "string" && /^[\w-]{1,64}$/.test(message.name)));
    let { content } = message;
    if (Array.isArray(content)) {
      valid(within(content.length, 32));
      content = content.map(part => {
        valid(only(part, ["type", "text"]) && part.type === "text" && typeof part.text === "string");
        return part.text;
      }).join("");
    }
    valid(nonempty(content));
    return { role: message.role, content };
  });
}

function parse(body, chat, tasks, headers) {
  check(isObject(body), 400, "invalid_request");
  const fields = chat ? chatFields : runFields;
  for (const key of Object.keys(body)) check(fields.includes(key), 400, "unsupported_parameter", key);
  check(body.stream === undefined || typeof body.stream === "boolean", 400, "invalid_stream", "stream");
  const id = chat ? body.model : body.taskId;
  check(nonempty(id), 400, "invalid_input", chat ? "model" : "taskId");
  const task = tasks.get(id);
  check(task, 404, "task_not_found", chat ? "model" : "taskId");
  const limit = chat ? body.max_completion_tokens ?? body.max_tokens : body.maxTokens;
  check(limit == null || within(limit, 32768), 400, "unsupported_parameter",
    chat ? (body.max_completion_tokens != null ? "max_completion_tokens" : "max_tokens") : "maxTokens");
  const user = chat ? body.user : body.endUser;
  check(user === undefined || (nonempty(user) && user.length <= 128 && !/[\x00-\x1f\x7f]/.test(user)),
    400, "invalid_end_user", chat ? "user" : "endUser");
  check(body.operationId === undefined || (typeof body.operationId === "string" &&
    /^[\w.~-]{1,128}$/.test(body.operationId)), 400, "invalid_operation_id");
  if (!chat) check(nonempty(body.input), 400, "invalid_input", "input");
  const messages = chat ? dialogue(body, headers) : [{ role: "user", content: body.input }];
  const bytes = messages.reduce((sum, message) => sum + utf8.encode(message.content).length, 0);
  check(bytes <= task.maxInputBytes, 413, "payload_too_large", chat ? "messages" : "input");
  return { id, task, messages, maxTokens: Math.min(limit ?? task.maxTokens, task.maxTokens) };
}

async function complete({ task, messages, maxTokens }, env) {
  const url = new URL(env.UPSTREAM_BASE_URL || "https://api.groq.com/openai/v1");
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  check((url.protocol === "https:" || (local && url.protocol === "http:")) &&
    !url.username && !url.password && !url.search && !url.hash, 500, "invalid_upstream");
  url.pathname = url.pathname.replace(/\/+$/, "") + "/chat/completions";
  const headers = { "Content-Type": "application/json" };
  if (env.UPSTREAM_API_KEY) headers.Authorization = "Bearer " + env.UPSTREAM_API_KEY;
  else check(local, 503, "upstream_key_required");

  // Rebuild the request. No client credentials, metadata or model overrides cross this boundary.
  const body = {
    model: env.UPSTREAM_MODEL || "openai/gpt-oss-20b",
    messages: [{ role: "system", content: task.task }, ...messages],
    [url.hostname === "api.openai.com" ? "max_completion_tokens" : "max_tokens"]: maxTokens,
    stream: false,
  };
  let result;
  try {
    const response = await fetch(url, {
      method: "POST", headers, body: JSON.stringify(body), redirect: "manual", signal: AbortSignal.timeout(20000),
    });
    try {
      if (!response.ok) throw new Error();
      result = await readJson(response, 256 * 1024);
    } finally {
      await response.body?.cancel();
    }
  } catch {
    throw new Problem(502, "upstream_failure");
  }

  const choice = result?.choices?.[0];
  const raw = choice?.message?.content;
  check(nonempty(raw) && !choice.message.refusal &&
    (choice.finish_reason == null || choice.finish_reason === "stop"), 502, "invalid_output");
  const text = task.labels ? normalizeLabel(raw, task.labels) : raw;
  check(text, 502, "invalid_output");
  const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const prompt_tokens = count(result.usage?.prompt_tokens);
  const completion_tokens = count(result.usage?.completion_tokens);
  const total_tokens = count(result.usage?.total_tokens) || prompt_tokens + completion_tokens;
  return { text, usage: { prompt_tokens, completion_tokens, total_tokens } };
}

function deliver({ id, task }, { text, usage }, body, chat, headers) {
  const receiptId = crypto.randomUUID();
  headers.set("X-Receipt-Id", receiptId);
  const counts = { inputUnits: usage.prompt_tokens, outputUnits: usage.completion_tokens, totalUnits: usage.total_tokens };
  const base = { id: "chatcmpl-" + receiptId, model: id, created: Math.floor(Date.now() / 1000) };
  const message = { role: "assistant", content: text };
  if (!body.stream) {
    const reply = chat
      ? { ...base, object: "chat.completion", choices: [{ index: 0, message, finish_reason: "stop" }], usage }
      : { outputText: text, ...(task.labels && { outputLabel: text }), receiptId, ...counts };
    return Response.json(reply, { headers });
  }

  // Only validated answers reach the wire, including for stream=true.
  headers.set("Content-Type", "text/event-stream; charset=utf-8");
  headers.set("X-4O2-Delivery", "buffered");
  const events = [];
  if (chat) {
    const chunk = { ...base, object: "chat.completion.chunk" };
    const includeUsage = body.stream_options?.include_usage;
    for (const [delta, finish_reason] of [[message, null], [{}, "stop"]]) {
      events.push({ ...chunk, choices: [{ index: 0, delta, finish_reason }], ...(includeUsage && { usage: null }) });
    }
    if (includeUsage) events.push({ ...chunk, choices: [], usage });
  } else {
    events.push({ delta: text, usage: counts });
  }
  return new Response(events.map(event => "data: " + JSON.stringify(event) + "\n\n").join("") + "data: [DONE]\n\n", { headers });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const chat = pathname === "/v1/chat/completions";
    const models = pathname === "/v1/models";
    const health = pathname === "/health";
    const headers = new Headers({ "Cache-Control": "no-store", Vary: "Origin" });
    try {
      const origin = request.headers.get("Origin");
      if (origin !== null) {
        const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").map(value => value.trim());
        check(/^https?:\/\//.test(origin) && allowed.includes(origin), 403, "origin_denied");
        headers.set("Access-Control-Allow-Origin", origin);
        headers.set("Access-Control-Expose-Headers", "X-Receipt-Id, X-4O2-Delivery, X-4O2-Ignored-Params");
      }
      check(health || models || chat || pathname === "/v1/run", 404, "not_found");
      const method = health || models ? "GET" : "POST";
      if (request.method === "OPTIONS") {
        headers.set("Access-Control-Allow-Methods", method + ", OPTIONS");
        headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
        return new Response(null, { status: 204, headers });
      }
      check(request.method === method, 405, "method_not_allowed");
      if (health) return Response.json({ ok: true }, { headers });

      if (env.SELF_HOST_RUN_KEY) {
        check(await authorized(request.headers.get("Authorization"), env.SELF_HOST_RUN_KEY), 401, "invalid_run_key");
      } else {
        check(env.localLoopback === true, 503, "run_key_required");
      }
      const tasks = await taskTable(env);
      if (models) {
        const data = [...tasks.keys()].map(id => ({ id, object: "model", created: 0, owned_by: "self-hosted" }));
        return Response.json({ object: "list", data }, { headers });
      }
      const body = await readJson(request, 65536);
      const command = parse(body, chat, tasks, headers);
      const answer = await complete(command, env);
      return deliver(command, answer, body, chat, headers);
    } catch (error) {
      const problem = error instanceof Problem ? error : new Problem(500, "configuration_error");
      const { status, message: code, param } = problem;
      const type = status >= 500 ? "server_error" : "invalid_request_error";
      return Response.json({ error: chat || models ? { code, message: code, type, param } : code }, { status, headers });
    }
  },
};
