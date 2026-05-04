import { execa } from 'execa';
import fs from 'fs';
import path from 'path';

export async function runBootstrap(
  wtPath: string,
  localDir: string,
  onLine?: (line: string) => void,
): Promise<void> {
  const script = path.join(localDir, 'local', 'bin', 'bootstrap');

  try {
    fs.accessSync(script, fs.constants.X_OK);
  } catch {
    return;
  }

  const proc = execa(script, [wtPath], { all: true });

  if (onLine && proc.all) {
    let buf = '';
    proc.all.on('data', (chunk: Buffer) => {
      buf += chunk.toString();
      const lines = buf.split('\n');
      buf = lines.pop() ?? '';
      lines.forEach(onLine);
    });
    proc.all.on('end', () => { if (buf) onLine(buf); });
  }

  await proc;
}

export async function runConfigRemove(wtPath: string): Promise<void> {
  try {
    await execa('config', ['remove', wtPath], { stdio: 'inherit' });
  } catch (e) {
    console.warn(`config remove failed (continuing): ${e instanceof Error ? e.message : String(e)}`);
  }
}
