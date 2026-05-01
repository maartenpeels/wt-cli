import { describe, it, expect, vi, beforeEach } from 'vitest';
import path from 'path';

vi.mock('execa');
vi.mock('fs');

import { execa } from 'execa';
import fs from 'fs';

const mockExeca = vi.mocked(execa);
const mockExistsSync = vi.mocked(fs.existsSync);
const mockReaddirSync = vi.mocked(fs.readdirSync);

// Import after mocks are set up
const { getWorkspaceContext, WorkspaceError } = await import('../workspace.js');

describe('getWorkspaceContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExistsSync.mockReturnValue(true);
  });

  it('detects context from inside a regular worktree', async () => {
    mockExeca
      .mockResolvedValueOnce({ stdout: '/home/u/projects/myapp-feature' } as any)
      .mockResolvedValueOnce({ stdout: '/home/u/projects/myapp/.git' } as any);

    const ctx = await getWorkspaceContext('/home/u/projects/myapp-feature');

    expect(ctx.baseRepoPath).toBe('/home/u/projects/myapp');
    expect(ctx.workspaceRoot).toBe('/home/u/projects');
    expect(ctx.localDir).toBe('/home/u/projects/myapp-local');
  });

  it('detects context from inside the main repo', async () => {
    mockExeca
      .mockResolvedValueOnce({ stdout: '/home/u/projects/myapp' } as any)
      .mockResolvedValueOnce({ stdout: '.git' } as any);

    const ctx = await getWorkspaceContext('/home/u/projects/myapp');

    expect(ctx.baseRepoPath).toBe('/home/u/projects/myapp');
    expect(ctx.workspaceRoot).toBe('/home/u/projects');
  });

  it('detects context from inside a -local repo', async () => {
    mockExeca.mockResolvedValueOnce({ stdout: '/home/u/projects/myapp-local' } as any);

    const ctx = await getWorkspaceContext('/home/u/projects/myapp-local');

    expect(ctx.baseRepoPath).toBe('/home/u/projects/myapp');
    expect(ctx.localDir).toBe('/home/u/projects/myapp-local');
  });

  it('detects context from parent directory with a -local repo', async () => {
    mockExeca.mockRejectedValueOnce(new Error('not a git repo'));
    mockReaddirSync.mockReturnValue(['myapp', 'myapp-local'] as any);
    mockExistsSync.mockImplementation((p) =>
      typeof p === 'string' && (p.endsWith('myapp-local/.git') || p.endsWith('myapp'))
    );

    const ctx = await getWorkspaceContext('/home/u/projects');

    expect(ctx.workspaceRoot).toBe('/home/u/projects');
    expect(ctx.baseRepoPath).toBe('/home/u/projects/myapp');
  });

  it('throws WorkspaceError when not in a repo and no -local dir found', async () => {
    mockExeca.mockRejectedValueOnce(new Error('not a git repo'));
    mockReaddirSync.mockReturnValue([] as any);

    await expect(getWorkspaceContext('/home/u/projects')).rejects.toBeInstanceOf(WorkspaceError);
  });

  it('throws WorkspaceError when multiple -local repos are found', async () => {
    mockExeca.mockRejectedValueOnce(new Error('not a git repo'));
    mockReaddirSync.mockReturnValue(['myapp-local', 'otherapp-local'] as any);
    mockExistsSync.mockImplementation((p) =>
      typeof p === 'string' && (p.endsWith('-local/.git'))
    );

    await expect(getWorkspaceContext('/home/u/projects')).rejects.toBeInstanceOf(WorkspaceError);
  });

  it('throws WorkspaceError when base repo directory does not exist', async () => {
    mockExeca.mockRejectedValueOnce(new Error('not a git repo'));
    mockReaddirSync.mockReturnValue(['myapp-local'] as any);
    mockExistsSync.mockImplementation((p) => {
      if (typeof p === 'string' && p.endsWith('myapp-local/.git')) return true;
      return false; // base repo does not exist
    });

    await expect(getWorkspaceContext('/home/u/projects')).rejects.toBeInstanceOf(WorkspaceError);
  });
});
