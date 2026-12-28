// A separate, player-initiated text call. The app supplies its reviewed Puter SDK.
// No automatic retry or transfer between this provider and the shared pool.
export async function askPlayer(puter, task, input, { model, signal } = {}) {
  signal?.throwIfAborted();
  if (![task,input,model].every(x => typeof x === 'string' && x.trim()) ||
      new TextEncoder().encode(JSON.stringify([task,input])).length > 16384)
    throw Error('Invalid text or model');
  const reply = await puter.ai.chat([
    {role:'system',content:task}, {role:'user',content:input}
  ], {model, signal, stream:false, normalize:true, max_tokens:512, fallback:false, refusalFallback:false});
  signal?.throwIfAborted();
  const text = reply?.message?.content;
  if (reply?.finish_reason === 'length' || reply?.stopReason === 'max_tokens') throw Error('Truncated');
  if (reply?.finish_reason !== 'stop' || (reply.stopReason && reply.stopReason !== 'end_turn') ||
      reply.error || reply.message?.tool_calls?.length || typeof text !== 'string' || !text.trim())
    throw Error('Incomplete player reply');
  return {outputText:text,op:null,source:'Puter'};
}
