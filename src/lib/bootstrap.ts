import { execa } from 'execa';
import fs from 'fs';
import path from 'path';

export async function runBootstrap(wtPath: string, localDir: string): Promise<void> {
  const script = path.join(localDir, 'local', 'bin', 'bootstrap');

  try {
    fs.accessSync(script, fs.constants.X_OK);
  } catch {
    return; // Not executable — skip silently
  }

  await execa(script, [wtPath], { stdio: 'inherit' });
}

export async function runConfigRemove(wtPath: string): Promise<void> {
  try {
    await execa('config', ['remove', wtPath], { stdio: 'inherit' });
  } catch (e) {
    console.warn(`config remove failed (continuing): ${e instanceof Error ? e.message : String(e)}`);
  }
}
