// Provider-independent adapter. `callTool` is the host's connected MCP client.
// Upstream lecture agent turns observations into structured visual instructions.
// No transcript text is evaluated as JavaScript; no microphone/browser capture.
export async function followLecture(events, callTool, { sessionId, source = 'lecture', onResult = () => {} } = {}) {
  if (!sessionId) throw Error('Explicit sessionId required.');
  for await (const event of events) {
    const operation = event.operation || 'push';
    if (!['start','push','pause','resume','cancel','status'].includes(operation)) throw Error('Unsupported lecture event operation.');
    const args = { sessionId, operation };
    if (operation === 'start') {
      if (event.scene) args.scene=event.scene;
      if (event.recipe) args.recipe=event.recipe;
    }
    if (operation === 'push') {
      if (!Number.isSafeInteger(event.sequence) || event.sequence<0) throw Error('Lecture packets require a nonnegative sequence.');
      Object.assign(args,{source,sequence:event.sequence,mode:event.mode||'interrupt',cues:event.cues});
    }
    const result = await callTool('desmos_flow',args);
    if (result?.isError) throw Error(result.content?.[0]?.text || 'Desmos flow tool failed.');
    const data = result?.structuredContent ?? result;
    if(data?.flow?.lastError)throw Error(data.flow.lastError);
    await onResult(data,event);
  }
}
