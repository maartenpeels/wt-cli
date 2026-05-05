import React, { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { TextInput, StatusMessage, Spinner } from '@inkjs/ui';
import path from 'path';
import { WorkspaceContext } from '../../lib/workspace.js';
import { addWorktree, fetchBranch } from '../../lib/git.js';
import { runBootstrap } from '../../lib/bootstrap.js';
import DevModal from './DevModal.js';
import { useModalFocus } from '../FocusContext.js';

type Phase = 'branch-input' | 'creating' | 'dev-choice' | 'done' | 'error';

interface Props {
  ctx: WorkspaceContext;
  fetchFirst?: boolean;
  onDone: () => void;
  onCancel: () => void;
}

export default function AddModal({ ctx, fetchFirst = false, onDone, onCancel }: Props) {
  const [phase, setPhase] = useState<Phase>('branch-input');
  const [branch, setBranch] = useState('');
  const [wtPath, setWtPath] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const ready = useModalFocus();

  useInput((input, key) => {
    if (!ready.current) return;
    if (phase === 'branch-input' && key.escape) { onCancel(); return; }
    if (phase === 'error') { onCancel(); return; }
  });

  async function handleBranch(value: string) {
    if (!value.trim()) { onCancel(); return; }
    const trimmed = value.trim();
    const dest = path.join(ctx.workspaceRoot, trimmed);
    setBranch(trimmed);
    setWtPath(dest);
    setPhase('creating');

    try {
      if (fetchFirst) {
        await fetchBranch(ctx.baseRepoPath, trimmed);
      }
      await addWorktree(ctx.baseRepoPath, trimmed, dest);
      await runBootstrap(dest, ctx.localDir);
      setPhase('dev-choice');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setPhase('error');
    }
  }

  if (phase === 'branch-input') {
    return (
      <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={60}>
        <Text bold>{fetchFirst ? 'Checkout PR' : 'Add worktree'}</Text>
        <Text> </Text>
        <Text>Branch name: </Text>
        <TextInput placeholder="feature/my-branch" onSubmit={handleBranch} />
        <Text> </Text>
        <Text dimColor>Esc to cancel</Text>
      </Box>
    );
  }

  if (phase === 'creating') {
    return (
      <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={60}>
        <Spinner label={fetchFirst ? `Fetching + creating: ${branch}…` : `Creating worktree: ${branch}…`} />
      </Box>
    );
  }

  if (phase === 'dev-choice') {
    return (
      <DevModal
        wtPath={wtPath}
        localDir={ctx.localDir}
        onDone={onDone}
        onCancel={onDone}
      />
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
