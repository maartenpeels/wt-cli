import { execa } from 'execa';
import fs from 'fs';
import path from 'path';

export interface WorkspaceContext {
  workspaceRoot: string;
  baseRepoPath: string;
  localDir: string;
}

export class WorkspaceError extends Error {}

export async function getWorkspaceContext(cwd = process.cwd()): Promise<WorkspaceContext> {
  let gitRoot: string | null = null;

  try {
    const result = await execa('git', ['rev-parse', '--show-toplevel'], { cwd });
    gitRoot = result.stdout.trim();
  } catch {
    // Not in a git repo — fall through to parent-dir detection
  }

  if (gitRoot) {
    const dirName = path.basename(gitRoot);

    if (dirName.endsWith('-local')) {
      const workspaceRoot = path.dirname(gitRoot);
      const baseRepoPath = path.join(workspaceRoot, dirName.slice(0, -6));
      if (!fs.existsSync(baseRepoPath)) {
        throw new WorkspaceError(`Target repository not found at ${baseRepoPath}`);
      }
      return { workspaceRoot, baseRepoPath, localDir: gitRoot };
    }

    const commonResult = await execa('git', ['-C', gitRoot, 'rev-parse', '--git-common-dir'], { cwd: gitRoot });
    const commonDir = commonResult.stdout.trim();
    const absoluteCommon = path.isAbsolute(commonDir)
      ? commonDir
      : path.join(gitRoot, commonDir);
    const baseRepoPath = path.resolve(absoluteCommon, '..');
    const workspaceRoot = path.dirname(baseRepoPath);

    return {
      workspaceRoot,
      baseRepoPath,
      localDir: path.join(workspaceRoot, `${path.basename(baseRepoPath)}-local`),
    };
  }

  // Not in a git repo — look for a single -local dir in cwd
  const entries = fs.readdirSync(cwd) as string[];
  const localDirs = entries.filter(
    (e) => e.endsWith('-local') && fs.existsSync(path.join(cwd, e, '.git'))
  );

  if (localDirs.length === 0) {
    throw new WorkspaceError(
      'Cannot determine workspace. Run from inside a repo or its parent directory.'
    );
  }
  if (localDirs.length > 1) {
    throw new WorkspaceError(
      'Multiple -local repos found. Please run from inside a specific repo.'
    );
  }

  const localDirName = localDirs[0]!;
  const baseName = localDirName.slice(0, -6);
  const baseRepoPath = path.join(cwd, baseName);

  if (!fs.existsSync(baseRepoPath)) {
    throw new WorkspaceError(`Base repository not found at ${baseRepoPath}`);
  }

  return {
    workspaceRoot: cwd,
    baseRepoPath,
    localDir: path.join(cwd, localDirName),
  };
}
