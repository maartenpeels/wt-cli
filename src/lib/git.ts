import { execa } from 'execa';
import fs from 'fs';

async function streamExeca(cmd: string[], onLine?: (line: string) => void): Promise<void> {
  const [bin, ...args] = cmd as [string, ...string[]];
  const proc = execa(bin, args, { all: true });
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

export interface Worktree {
  path: string;
  branch: string;
  isMain: boolean;
  description?: string;
}

export interface WorktreeStatus {
  dirty: boolean;
  untracked: number;
}

export interface WorktreeWithStatus extends Worktree {
  status: WorktreeStatus;
}

export function parseWorktreeList(porcelain: string, baseRepoPath: string): Worktree[] {
  const blocks = porcelain.trim().split('\n\n').filter(Boolean);
  const result: Worktree[] = [];

  for (const block of blocks) {
    const lines = block.trim().split('\n');
    const pathLine = lines.find((l) => l.startsWith('worktree '));
    const branchLine = lines.find((l) => l.startsWith('branch '));
    const detached = lines.some((l) => l === 'detached');

    if (!pathLine) continue;

    const wtPath = pathLine.slice('worktree '.length);
    const branch = branchLine
      ? branchLine.slice('branch refs/heads/'.length)
      : '(detached HEAD)';
    const isMain = wtPath === baseRepoPath;

    // Skip bare git dir entries (no HEAD line)
    if (isMain && !detached && !branchLine && !lines.some((l) => l.startsWith('HEAD '))) continue;

    result.push({ path: wtPath, branch, isMain });
  }

  return result;
}

export async function listWorktrees(baseRepoPath: string): Promise<Worktree[]> {
  const { stdout } = await execa('git', ['-C', baseRepoPath, 'worktree', 'list', '--porcelain']);
  return parseWorktreeList(stdout, baseRepoPath).filter((wt) => fs.existsSync(wt.path));
}

export async function getWorktreeStatus(wtPath: string): Promise<WorktreeStatus> {
  const [diffResult, cachedResult, untrackedResult] = await Promise.all([
    execa('git', ['-C', wtPath, 'diff', '--quiet'], { reject: false }),
    execa('git', ['-C', wtPath, 'diff', '--cached', '--quiet'], { reject: false }),
    execa('git', ['-C', wtPath, 'ls-files', '--others', '--exclude-standard']),
  ]);

  const dirty = diffResult.exitCode !== 0 || cachedResult.exitCode !== 0;
  const untracked = untrackedResult.stdout
    ? untrackedResult.stdout.trim().split('\n').filter(Boolean).length
    : 0;

  return { dirty, untracked };
}

export async function getStatusShort(wtPath: string): Promise<string> {
  const { stdout } = await execa('git', ['-C', wtPath, 'status', '--short']);
  return stdout;
}

export async function addWorktree(
  baseRepoPath: string,
  branch: string,
  wtPath: string,
  onLine?: (line: string) => void,
): Promise<void> {
  const hasLocal = await execa('git', ['-C', baseRepoPath, 'show-ref', '--verify', '--quiet', `refs/heads/${branch}`])
    .then(() => true)
    .catch(() => false);

  if (hasLocal) {
    await streamExeca(['git', '-C', baseRepoPath, 'worktree', 'add', wtPath, branch], onLine);
    return;
  }

  const hasRemote = await execa('git', ['-C', baseRepoPath, 'show-ref', '--verify', '--quiet', `refs/remotes/origin/${branch}`])
    .then(() => true)
    .catch(() => false);

  if (hasRemote) {
    await streamExeca(['git', '-C', baseRepoPath, 'worktree', 'add', '--track', '-b', branch, wtPath, `origin/${branch}`], onLine);
    return;
  }

  const remoteHeadResult = await execa('git', ['-C', baseRepoPath, 'symbolic-ref', 'refs/remotes/origin/HEAD'])
    .then((r) => r.stdout.trim().replace('refs/remotes/', ''))
    .catch(() => '');

  if (remoteHeadResult) {
    const commit = await execa('git', ['-C', baseRepoPath, 'rev-parse', remoteHeadResult])
      .then((r) => r.stdout.trim());
    await streamExeca(['git', '-C', baseRepoPath, 'worktree', 'add', '-b', branch, wtPath, commit], onLine);
  } else {
    await streamExeca(['git', '-C', baseRepoPath, 'worktree', 'add', '-b', branch, wtPath], onLine);
  }

  await execa('git', ['-C', baseRepoPath, 'config', `branch.${branch}.remote`, 'origin']);
  await execa('git', ['-C', baseRepoPath, 'config', `branch.${branch}.merge`, `refs/heads/${branch}`]);
}

export async function removeWorktree(baseRepoPath: string, wtPath: string): Promise<void> {
  await execa('git', ['-C', baseRepoPath, 'worktree', 'remove', wtPath, '--force']);
}

export async function deleteBranch(baseRepoPath: string, branch: string, force = false): Promise<void> {
  await execa('git', ['-C', baseRepoPath, 'branch', force ? '-D' : '-d', branch]);
}

export async function setBranchDescription(baseRepoPath: string, branch: string, description: string): Promise<void> {
  await execa('git', ['-C', baseRepoPath, 'config', `branch.${branch}.description`, description]);
}

export async function getBranchDescription(baseRepoPath: string, branch: string): Promise<string> {
  const result = await execa('git', ['-C', baseRepoPath, 'config', '--get', `branch.${branch}.description`], { reject: false });
  return result.stdout.trim();
}

export async function fetchBranch(
  baseRepoPath: string,
  branch: string,
  onLine?: (line: string) => void,
): Promise<void> {
  await streamExeca(['git', '-C', baseRepoPath, 'fetch', 'origin', branch], onLine);
}

export interface RemoteBranch {
  name: string;
  date: string;
}

export async function listRemoteBranches(baseRepoPath: string): Promise<RemoteBranch[]> {
  const { stdout } = await execa('git', [
    '-C', baseRepoPath,
    'branch', '-r',
    '--sort=-committerdate',
    '--format=%(refname:short)\t%(committerdate:relative)',
  ]);
  return stdout
    .split('\n')
    .filter(Boolean)
    .filter(line => !line.includes('HEAD'))
    .map(line => {
      const tab = line.indexOf('\t');
      const name = line.slice(0, tab).trim().replace(/^origin\//, '');
      const date = line.slice(tab + 1).trim();
      return { name, date };
    });
}
