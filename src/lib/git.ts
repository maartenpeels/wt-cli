import { execa } from 'execa';

export interface Worktree {
  path: string;
  branch: string;
  isMain: boolean;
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
  return parseWorktreeList(stdout, baseRepoPath);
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
  wtPath: string
): Promise<void> {
  const hasLocal = await execa('git', ['-C', baseRepoPath, 'show-ref', '--verify', '--quiet', `refs/heads/${branch}`])
    .then(() => true)
    .catch(() => false);

  if (hasLocal) {
    await execa('git', ['-C', baseRepoPath, 'worktree', 'add', wtPath, branch]);
    return;
  }

  const hasRemote = await execa('git', ['-C', baseRepoPath, 'show-ref', '--verify', '--quiet', `refs/remotes/origin/${branch}`])
    .then(() => true)
    .catch(() => false);

  if (hasRemote) {
    await execa('git', ['-C', baseRepoPath, 'worktree', 'add', '--track', '-b', branch, wtPath, `origin/${branch}`]);
    return;
  }

  // New branch from remote HEAD
  const remoteHeadResult = await execa('git', ['-C', baseRepoPath, 'symbolic-ref', 'refs/remotes/origin/HEAD'])
    .then((r) => r.stdout.trim().replace('refs/remotes/', ''))
    .catch(() => '');

  if (remoteHeadResult) {
    await execa('git', ['-C', baseRepoPath, 'worktree', 'add', '-b', branch, wtPath, remoteHeadResult]);
  } else {
    await execa('git', ['-C', baseRepoPath, 'worktree', 'add', '-b', branch, wtPath]);
  }
}

export async function removeWorktree(baseRepoPath: string, wtPath: string): Promise<void> {
  await execa('git', ['-C', baseRepoPath, 'worktree', 'remove', wtPath, '--force']);
}

export async function deleteBranch(baseRepoPath: string, branch: string, force = false): Promise<void> {
  await execa('git', ['-C', baseRepoPath, 'branch', force ? '-D' : '-d', branch]);
}

export async function fetchBranch(baseRepoPath: string, branch: string): Promise<void> {
  await execa('git', ['-C', baseRepoPath, 'fetch', 'origin', branch]);
}
