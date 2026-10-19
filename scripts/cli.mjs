import { readFile } from 'node:fs/promises';

// Explicit runtime selection prevents editing a graph belonging to another chat.
const [runtimePath, name, argsFile] = process.argv.slice(2);
if (!runtimePath || !name) {
  console.error('Usage: node scripts/cli.mjs RUNTIME_JSON desmos_TOOL [ARGUMENTS_JSON_FILE]\nUse - as arguments file to read JSON from stdin.');
  process.exit(2);
}
const runtime = JSON.parse(await readFile(runtimePath, 'utf8'));
let args = {};
if (argsFile === '-') {
  let text = ''; for await (const c of process.stdin) text += c; args = JSON.parse(text);
} else if (argsFile) args = JSON.parse(await readFile(argsFile, 'utf8'));
const response = await fetch(`${runtime.baseUrl}/rpc`, { method: 'POST', headers: { authorization: `Bearer ${runtime.token}`, 'content-type': 'application/json' }, body: JSON.stringify({ name, arguments: args }) });
const result = await response.json();
if (!response.ok) { console.error(result.error); process.exit(1); }
if (result.imageData) delete result.imageData;
console.log(JSON.stringify(result, null, 2));
