// Node.js 22+. Set O4O2_OWNER_TOKEN to include the optional developer MCP calls.
const origin = 'https://4o2.org';
const estimateInput = { daily_input_units: 800, daily_output_units: 200, concurrent_users: 5 };

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(new URL(path, origin), {
    method,
    headers: {
      accept: 'application/json',
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`${method} ${path} failed (HTTP ${response.status}).`);
  return response;
}

async function callMcp(ownerToken) {
  if (!/^[A-Za-z0-9_-]+$/.test(ownerToken)) throw new Error('O4O2_OWNER_TOKEN must be base64url.');
  const headers = {
    accept: 'application/json, text/event-stream',
    authorization: `Bearer ${ownerToken}`,
  };
  let nextId = 1;
  async function rpc(method, params) {
    const id = nextId++;
    const response = await request('/v1/mcp', {
      method: 'POST',
      headers,
      body: { jsonrpc: '2.0', id, method, params },
    });
    const reply = await response.json();
    if (reply.error) throw new Error(`MCP ${method} failed (RPC ${reply.error.code}).`);
    if (reply.jsonrpc !== '2.0' || reply.id !== id || !reply.result) {
      throw new Error(`MCP ${method} returned an unexpected reply.`);
    }
    return { result: reply.result, response };
  }

  const { result: server, response } = await rpc('initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: '4o2-node-example', version: '1.0.0' },
  });
  headers['mcp-protocol-version'] = server.protocolVersion;
  const sessionId = response.headers.get('Mcp-Session-Id');
  if (sessionId) headers['mcp-session-id'] = sessionId;
  await request('/v1/mcp', {
    method: 'POST',
    headers,
    body: { jsonrpc: '2.0', method: 'notifications/initialized' },
  });

  const { result: { tools } } = await rpc('tools/list', {});
  const { result } = await rpc('tools/call', { name: '4o2_list_apps', arguments: {} });
  if (result.isError || result.content?.[0]?.type !== 'text') {
    throw new Error('MCP 4o2_list_apps did not return an app list.');
  }
  const { apps } = JSON.parse(result.content[0].text);
  return {
    protocolVersion: server.protocolVersion,
    tools: tools.map(({ name }) => name),
    apps: apps.map(({ app_id, name }) => ({ app_id, name })),
  };
}

try {
  const responses = await Promise.all([
    request('/health'),
    request('/v1/pool/status'),
    request('/v1/estimate', { method: 'POST', body: estimateInput }),
  ]);
  const [health, pool, estimate] = await Promise.all(responses.map((response) => response.json()));
  if (health.ok !== true || !health.service || !pool.gauge || !Number.isFinite(estimate.horizon_days)) {
    throw new Error('4O2 returned an unexpected public API response.');
  }

  const output = {
    health: { ok: health.ok, service: health.service, schemaVersion: health.schemaVersion },
    // This describes the service policy. The live health response reports service status.
    privacySummary: {
      storedPrompts: 0,
      storedImages: 0,
      storedResponses: 0,
      storedAccountPii: 0,
      userIds: 'Pairwise per app',
      inferenceTransport: 'Encrypted in transit to upstream AI APIs. Keep secrets and sensitive personal data out of inputs.',
    },
    poolStatus: { gauge: pool.gauge },
    estimate: { request: estimateInput, result: estimate },
  };

  const ownerToken = process.env.O4O2_OWNER_TOKEN?.trim();
  if (ownerToken) output.mcp = await callMcp(ownerToken);
  console.log(JSON.stringify(output, null, 2));
} catch (error) {
  console.error(`4O2 example failed. ${error.message}`);
  process.exitCode = 1;
}
