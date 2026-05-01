import React, { useEffect, useState } from 'react';
import { Box, Text, useApp } from 'ink';
import { Spinner } from '@inkjs/ui';
import { getWorkspaceContext } from '../lib/workspace.js';
import { listWorktrees, getWorktreeStatus, WorktreeWithStatus } from '../lib/git.js';
import path from 'path';

export default function StatusCommand() {
  const { exit } = useApp();
  const [rows, setRows] = useState<WorktreeWithStatus[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    getWorkspaceContext()
      .then(async (ctx) => {
        const wts = await listWorktrees(ctx.baseRepoPath);
        const withStatus = await Promise.all(
          wts.map(async (wt) => ({ ...wt, status: await getWorktreeStatus(wt.path) }))
        );
        setRows(withStatus);
      })
      .catch((e) => setError(e.message))
      .finally(() => setDone(true));
  }, []);

  useEffect(() => {
    if (done) (setImmediate as any)(() => exit());
  }, [done]);

  if (error) return <Text color="red">Error: {error}</Text>;
  if (!done) return <Spinner label="Loading…" />;

  const header = `${'BRANCH'.padEnd(30)} ${'PATH'.padEnd(22)} STATUS`;
  const divider = `${'-'.repeat(30)} ${'-'.repeat(22)} ------`;

  return (
    <Box flexDirection="column">
      <Text dimColor>{header}</Text>
      <Text dimColor>{divider}</Text>
      {rows.map((wt) => {
        const branch = (wt.isMain ? `${wt.branch} (MAIN)` : wt.branch).padEnd(30);
        const dir = (`./${path.basename(wt.path)}`).padEnd(22);
        const status = wt.status.dirty
          ? `dirty${wt.status.untracked > 0 ? `, ${wt.status.untracked} untracked` : ''}`
          : wt.status.untracked > 0 ? `${wt.status.untracked} untracked` : 'clean';
        const color = wt.status.dirty ? 'yellow' : wt.status.untracked > 0 ? 'yellow' : 'green';
        return (
          <Box key={wt.path}>
            <Text>{branch} {dir} </Text>
            <Text color={color as any}>{status}</Text>
          </Box>
        );
      })}
    </Box>
  );
}
