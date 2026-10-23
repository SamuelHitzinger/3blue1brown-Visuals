import { readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';

/** Replace a file so readers always see either the old or the new complete contents. */
export async function atomicWrite(path: string, data: string | Uint8Array) {
  const tmp = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(tmp, data, { mode: 0o600 });
    for (let attempt = 0; ; attempt++) {
      try { await rename(tmp, path); return; }
      catch (error) {
        // Windows readers/antivirus may briefly prevent replacement. Never unlink the destination.
        const code = (error as NodeJS.ErrnoException).code;
        if (attempt >= 4 || !['EPERM', 'EACCES', 'EBUSY'].includes(code ?? '')) throw error;
        await delay(10 * 2 ** attempt);
      }
    }
  } catch (error) { await unlink(tmp).catch(() => {}); throw error; }
}

/** Read a UTF-8 file, or undefined when it does not exist. */
export async function readSaved(path: string): Promise<string | undefined> {
  try { return await readFile(path, 'utf8'); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined; throw error; }
}
