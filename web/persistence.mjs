// Return an explicit save outcome. A successful graph edit is not a successful
// disk write; callers must surface "applied but unsaved" when this fails.
export async function checkpoint(send, getState, lease) {
  if (!lease) return { saved: false, error: 'No active renderer ownership.' };
  try { await send({ state: getState(), lease }); return { saved: true }; }
  catch (error) { return { saved: false, error: `Graph applied but unsaved: ${error.message}` }; }
}
