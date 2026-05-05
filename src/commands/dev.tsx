import React, { useEffect, useState } from 'react';
import { Box, Text, useApp } from 'ink';
import { Select, Spinner } from '@inkjs/ui';
import path from 'path';
import { getWorkspaceContext } from '../lib/workspace.js';
import { listWorktrees, getWorktreeStatus, WorktreeWithStatus } from '../lib/git.js';
import DevModal from '../ui/modals/DevModal.js';

type Phase = 'loading' | 'select' | 'opening' | 'done' | 'error';

interface Props { name?: string; }

export default function DevCommand({ name }: Props) {
  const { exit } = useApp();
  const [phase, setPhase] = useState<Phase>('loading');
  const [worktrees, setWorktrees] = useState<WorktreeWithStatus[]>([]);
  const [wtPath, setWtPath] = useState('');
  const [localDir, setLocalDir] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    getWorkspaceContext()
      .then(async (ctx) => {
        setLocalDir(ctx.localDir);
        const wts = await listWorktrees(ctx.baseRepoPath);
        const withStatus = await Promise.all(
          wts.map(async (w) => ({ ...w, status: await getWorktreeStatus(w.path) }))
        );

        if (name) {
          const found = withStatus.find((w) => w.branch === name || path.basename(w.path) === name);
          if (!found) { setErrorMsg(`Worktree not found: ${name}`); setPhase('error'); return; }
          setWtPath(found.path);
          setPhase('opening');
        } else {
          setWorktrees(withStatus);
          setPhase('select');
        }
      })
      .catch((e) => { setErrorMsg(e.message); setPhase('error'); });
  }, []);

  useEffect(() => {
    if (phase === 'done') (setImmediate as any)(() => exit());
  }, [phase]);

  if (phase === 'loading') return <Spinner label="Loading worktrees…" />;
  if (phase === 'error') return <Text color="red">Error: {errorMsg}</Text>;

  if (phase === 'select') {
    const options = worktrees.map((wt) => ({
      value: wt.path,
      label: `${(wt.isMain ? `${wt.branch} (MAIN)` : wt.branch).padEnd(30)}  ./${path.basename(wt.path)}`,
    }));
    return (
      <Box flexDirection="column">
        <Text bold>Open dev session for:</Text>
        <Select options={options} onChange={(value) => { setWtPath(value); setPhase('opening'); }} />
      </Box>
    );
  }

  if (phase === 'opening') {
    return (
      <DevModal
        wtPath={wtPath}
        localDir={localDir}
        onDone={() => setPhase('done')}
        onCancel={() => setPhase('done')}
      />
    );
  }

  return null;
}
