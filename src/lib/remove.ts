import path from 'path';
import { WorktreeWithStatus, removeWorktree } from './git.js';
import { killTmuxSession, killCmuxWorkspace } from './multiplexer.js';
import { runConfigRemove } from './bootstrap.js';
import { WorkspaceContext } from './workspace.js';

// Runs the full cleanup chain for a worktree: external config, session teardown,
// then git worktree removal. Throws if any step fails.
export async function removeWorktreeWithCleanup(
  worktree: WorktreeWithStatus,
  ctx: WorkspaceContext,
): Promise<void> {
  await runConfigRemove(worktree.path);
  await killTmuxSession(worktree.path);
  if (worktree.branch !== '(detached HEAD)') {
    await killCmuxWorkspace(path.basename(ctx.baseRepoPath), worktree.branch);
  }
  await removeWorktree(ctx.baseRepoPath, worktree.path);
}
