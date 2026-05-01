import React, { useEffect, useState } from 'react';
import { Box, Text, useApp } from 'ink';
import { Select, Spinner } from '@inkjs/ui';
import path from 'path';
import { getWorkspaceContext } from '../lib/workspace.js';
import { listWorktrees, getWorktreeStatus, WorktreeWithStatus } from '../lib/git.js';

interface Props {
  onSelect: (selectedPath: string) => void;
}

export default function LsCommand({ onSelect }: Props) {
  const { exit } = useApp();
  const [worktrees, setWorktrees] = useState<WorktreeWithStatus[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getWorkspaceContext()
      .then(async (ctx) => {
        const wts = await listWorktrees(ctx.baseRepoPath);
        const withStatus = await Promise.all(
          wts.map(async (wt) => ({ ...wt, status: await getWorktreeStatus(wt.path) }))
        );
        setWorktrees(withStatus);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner label="Loading worktrees…" />;
  if (error) return <Text color="red">Error: {error}</Text>;

  const options = worktrees.map((wt) => ({
    value: wt.path,
    label: `${(wt.isMain ? `${wt.branch} (MAIN)` : wt.branch).padEnd(30)}  ./${path.basename(wt.path)}`,
  }));

  return (
    <Box flexDirection="column">
      <Text bold>Go to worktree:</Text>
      <Select
        options={options}
        onChange={(value) => {
          onSelect(value);
          exit();
        }}
      />
    </Box>
  );
}
