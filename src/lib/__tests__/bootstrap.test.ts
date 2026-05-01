import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('execa');
vi.mock('fs');

import { execa } from 'execa';
import fs from 'fs';

const mockExeca = vi.mocked(execa);
const mockAccessSync = vi.mocked(fs.accessSync);

const { runBootstrap, runConfigRemove } = await import('../bootstrap.js');

describe('runBootstrap', () => {
  beforeEach(() => vi.clearAllMocks());

  it('runs bootstrap script when executable', async () => {
    mockAccessSync.mockReturnValue(undefined);
    mockExeca.mockResolvedValue({ stdout: '' } as any);

    await runBootstrap('/home/u/projects/myapp-feature', '/home/u/projects/myapp-local');

    expect(mockExeca).toHaveBeenCalledWith(
      '/home/u/projects/myapp-local/local/bin/bootstrap',
      ['/home/u/projects/myapp-feature'],
      expect.any(Object)
    );
  });

  it('skips silently when bootstrap script is not executable', async () => {
    mockAccessSync.mockImplementation(() => { throw new Error('EACCES'); });

    await runBootstrap('/home/u/projects/myapp-feature', '/home/u/projects/myapp-local');

    expect(mockExeca).not.toHaveBeenCalled();
  });
});

describe('runConfigRemove', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls config remove with the worktree path', async () => {
    mockExeca.mockResolvedValue({ stdout: '' } as any);

    await runConfigRemove('/home/u/projects/myapp-feature');

    expect(mockExeca).toHaveBeenCalledWith('config', ['remove', '/home/u/projects/myapp-feature'], expect.any(Object));
  });

  it('resolves without throwing when config remove fails', async () => {
    mockExeca.mockRejectedValue(new Error('config not found'));

    await expect(runConfigRemove('/home/u/projects/myapp-feature')).resolves.toBeUndefined();
  });
});
