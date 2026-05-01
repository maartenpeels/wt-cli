import { describe, it, expect } from 'vitest';
import { parseWorktreeList } from '../git.js';

const PORCELAIN = `worktree /home/u/projects/myapp
HEAD abc123
branch refs/heads/main

worktree /home/u/projects/myapp-feature
HEAD def456
branch refs/heads/feature-auth

worktree /home/u/projects/myapp-detached
HEAD ghi789
detached

`;

describe('parseWorktreeList', () => {
  it('parses all worktrees including detached', () => {
    const result = parseWorktreeList(PORCELAIN, '/home/u/projects/myapp');
    expect(result).toHaveLength(3);
  });

  it('marks the main repo as isMain', () => {
    const result = parseWorktreeList(PORCELAIN, '/home/u/projects/myapp');
    expect(result[0]).toMatchObject({ path: '/home/u/projects/myapp', branch: 'main', isMain: true });
  });

  it('parses non-main worktrees with isMain false', () => {
    const result = parseWorktreeList(PORCELAIN, '/home/u/projects/myapp');
    expect(result[1]).toMatchObject({ path: '/home/u/projects/myapp-feature', branch: 'feature-auth', isMain: false });
  });

  it('uses (detached HEAD) for detached worktrees', () => {
    const result = parseWorktreeList(PORCELAIN, '/home/u/projects/myapp');
    expect(result[2]).toMatchObject({ branch: '(detached HEAD)', isMain: false });
  });

  it('excludes the main repo worktree entry from non-main results', () => {
    const result = parseWorktreeList(PORCELAIN, '/home/u/projects/myapp');
    const nonMain = result.filter((w) => !w.isMain);
    expect(nonMain).toHaveLength(2);
  });
});
