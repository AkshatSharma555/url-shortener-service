import { it, expect, vi } from 'vitest';

import { logStream } from '../src/core/telemetry';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

it('only ships safe event fields and rotates the project log', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'atlas-log-test-'));
  const path = join(dir, 'test.jsonl');
  const stream = logStream(path);
  const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  try {
    await writeFile(path, Buffer.alloc(8 * 1024 * 1024));
    stream.write(JSON.stringify({event:'request_completed', statusCode:201, requestId:'correlation',
      headers:{authorization:'synthetic'}, originalUrl:'forbidden', err:'forbidden', body:'forbidden'}));
    await stream.flushWrites();
    expect(JSON.parse(await readFile(path,'utf8'))).toEqual({event:'request_completed',statusCode:201,requestId:'correlation'});
    expect((await readFile(path+'.1')).length).toBe(8*1024*1024);
  } finally {
    stdout.mockRestore();
    await rm(path, {force:true});
    await rm(path+'.1', {force:true});
    await import('node:fs/promises').then(fs => fs.rmdir(dir));
  }
});
