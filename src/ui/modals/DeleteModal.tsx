import React, { useState, useEffect } from 'react';
import { Box, Text, useInput } from 'ink';
import { StatusMessage, Spinner } from '@inkjs/ui';
import { WorktreeWithStatus, getStatusShort, deleteBranch } from '../../lib/git.js';
import { WorkspaceContext } from '../../lib/workspace.js';
import { removeWorktreeWithCleanup } from '../../lib/remove.js';
import { useModalFocus } from '../FocusContext.js';

type Phase = 'loading-status' | 'confirm' | 'confirm-dirty' | 'removing' | 'branch-delete' | 'error';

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
  const ready = useModalFocus();

  useEffect(() => {
    getStatusShort(worktree.path)
      .then((out) => {
        setStatusOutput(out.trim());
        setPhase(out.trim() ? 'confirm-dirty' : 'confirm');
      })
      .catch(() => setPhase('confirm'));
  }, []);

  useInput((input, key) => {
    if (!ready.current) return;
    if (phase === 'confirm' || phase === 'confirm-dirty') {
      if (key.escape) { onCancel(); return; }
      if (input.toLowerCase() === 'y') doRemove();
      else if (input.toLowerCase() === 'n' || key.return) onCancel();
    } else if (phase === 'branch-delete') {
      if (input.toLowerCase() === 'y') doDeleteBranch(true);
      else if (input.toLowerCase() === 'n' || key.return || key.escape) doDeleteBranch(false);
    } else if (phase === 'error') {
      onCancel();
    }
  });

  async function doRemove() {
    setPhase('removing');
    try {
      await removeWorktreeWithCleanup(worktree, ctx);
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

  async function doDeleteBranch(deleteIt: boolean) {
    if (deleteIt) {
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
        <Text dimColor>Esc to cancel</Text>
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
        <Text dimColor>Esc to cancel</Text>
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
