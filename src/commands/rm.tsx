import React, { useEffect, useState } from 'react';
import { Box, Text, useApp } from 'ink';
import { Select, Spinner } from '@inkjs/ui';
import path from 'path';
import { getWorkspaceContext, WorkspaceContext } from '../lib/workspace.js';
import { listWorktrees, getWorktreeStatus, WorktreeWithStatus } from '../lib/git.js';
import DeleteModal from '../ui/modals/DeleteModal.js';

type Phase = 'loading' | 'select' | 'confirm' | 'done' | 'error';

interface Props { branch?: string; }

export default function RmCommand({ branch }: Props) {
  const { exit } = useApp();
  const [phase, setPhase] = useState<Phase>('loading');
  const [ctx, setCtx] = useState<WorkspaceContext | null>(null);
  const [worktrees, setWorktrees] = useState<WorktreeWithStatus[]>([]);
  const [selected, setSelected] = useState<WorktreeWithStatus | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    getWorkspaceContext()
      .then(async (c) => {
        setCtx(c);
        const wts = await listWorktrees(c.baseRepoPath);
        const nonMain = await Promise.all(
          wts.filter((w) => !w.isMain).map(async (w) => ({ ...w, status: await getWorktreeStatus(w.path) }))
        );

        if (branch) {
          const found = nonMain.find((w) => w.branch === branch || path.basename(w.path) === branch);
          if (!found) { setErrorMsg(`Worktree not found: ${branch}`); setPhase('error'); return; }
          setSelected(found);
          setPhase('confirm');
        } else {
          setWorktrees(nonMain);
          setPhase(nonMain.length === 0 ? 'done' : 'select');
        }
      })
      .catch((e) => { setErrorMsg(e.message); setPhase('error'); });
  }, []);

  useEffect(() => {
    if (phase === 'done') (setImmediate as any)(() => exit());
  }, [phase]);

  if (phase === 'loading') return <Spinner label="Loading worktrees…" />;
  if (phase === 'error') return <Text color="red">Error: {errorMsg}</Text>;
  if (phase === 'done') return <Text color="green">Done.</Text>;

  if (phase === 'select') {
    const options = worktrees.map((wt) => ({
      value: wt.path,
      label: `${wt.branch.padEnd(30)}  ./${path.basename(wt.path)}`,
    }));
    return (
      <Box flexDirection="column">
        <Text bold>Remove worktree:</Text>
        <Select
          options={options}
          onChange={(value) => {
            const wt = worktrees.find((w) => w.path === value)!;
            setSelected(wt);
            setPhase('confirm');
          }}
        />
      </Box>
    );
  }

  if (phase === 'confirm' && selected && ctx) {
    return (
      <DeleteModal
        worktree={selected}
        ctx={ctx}
        onDone={() => setPhase('done')}
        onCancel={() => setPhase('done')}
      />
    );
  }

  return null;
}
