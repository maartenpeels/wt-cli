import React, { useState, useEffect } from 'react';
import { Box, Text } from 'ink';
import { TextInput, StatusMessage, Spinner } from '@inkjs/ui';
import path from 'path';
import { WorktreeWithStatus, getStatusShort, removeWorktree, deleteBranch } from '../../lib/git.js';
import { killTmuxSession, killCmuxWorkspace } from '../../lib/multiplexer.js';
import { runConfigRemove } from '../../lib/bootstrap.js';
import { WorkspaceContext } from '../../lib/workspace.js';

type Phase = 'loading-status' | 'confirm' | 'confirm-dirty' | 'branch-delete' | 'removing' | 'done' | 'error';

interface Props {
  worktree: WorktreeWithStatus;
  ctx: WorkspaceContext;
  onDone: () => void;
  onCancel: () => void;
}

export default function DeleteModal({ worktree, ctx, onDone, onCancel }: Props) {
  const [phase, setPhase] = useState<Phase>('loading-status');
  const [statusOutput, setStatusOutput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    getStatusShort(worktree.path)
      .then((out) => {
        setStatusOutput(out.trim());
        setPhase(out.trim() ? 'confirm-dirty' : 'confirm');
      })
      .catch(() => setPhase('confirm'));
  }, []);

  async function doRemove() {
    setPhase('removing');
    try {
      await runConfigRemove(worktree.path);
      await killTmuxSession(worktree.path);
      if (worktree.branch !== '(detached HEAD)') {
        await killCmuxWorkspace(path.basename(ctx.baseRepoPath), worktree.branch);
      }
      await removeWorktree(ctx.baseRepoPath, worktree.path);
      if (worktree.branch !== '(detached HEAD)') {
        setPhase('branch-delete');
      } else {
        onDone();
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setPhase('error');
    }
  }

  async function handleBranchDelete(value: string) {
    const v = value.trim().toLowerCase();
    if (v === 'y') {
      try {
        await deleteBranch(ctx.baseRepoPath, worktree.branch, false);
      } catch {
        try { await deleteBranch(ctx.baseRepoPath, worktree.branch, true); } catch {}
      }
    }
    onDone();
  }

  if (phase === 'loading-status') {
    return <Box borderStyle="round" paddingX={2} paddingY={1} width={60}><Spinner label="Checking status…" /></Box>;
  }

  if (phase === 'confirm-dirty') {
    return (
      <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={70}>
        <Text bold color="yellow">Worktree has uncommitted changes:</Text>
        <Text> </Text>
        {statusOutput.split('\n').map((l, i) => <Text key={i} dimColor>{l}</Text>)}
        <Text> </Text>
        <Text>Proceed with removal? [y/N]: </Text>
        <TextInput placeholder="N" onSubmit={(v) => v.toLowerCase() === 'y' ? doRemove() : onCancel()} />
      </Box>
    );
  }

  if (phase === 'confirm') {
    return (
      <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={60}>
        <Text bold>Remove worktree?</Text>
        <Text dimColor>{worktree.path}</Text>
        <Text> </Text>
        <Text>Confirm [y/N]: </Text>
        <TextInput placeholder="N" onSubmit={(v) => v.toLowerCase() === 'y' ? doRemove() : onCancel()} />
      </Box>
    );
  }

  if (phase === 'removing') {
    return <Box borderStyle="round" paddingX={2} paddingY={1} width={60}><Spinner label="Removing worktree…" /></Box>;
  }

  if (phase === 'branch-delete') {
    return (
      <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={60}>
        <Text>Also delete branch <Text color="cyan">{worktree.branch}</Text>? [y/N]: </Text>
        <TextInput placeholder="N" onSubmit={handleBranchDelete} />
      </Box>
    );
  }

  if (phase === 'error') {
    return (
      <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={60}>
        <StatusMessage variant="error">{errorMsg}</StatusMessage>
        <Text dimColor>Press any key to dismiss</Text>
      </Box>
    );
  }

  return null;
}
