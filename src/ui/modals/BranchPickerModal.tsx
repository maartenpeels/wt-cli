import React, { useEffect, useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { Spinner, StatusMessage } from '@inkjs/ui';
import path from 'path';
import { WorkspaceContext } from '../../lib/workspace.js';
import { listRemoteBranches, listWorktrees, addWorktree, fetchBranch } from '../../lib/git.js';
import { runBootstrap } from '../../lib/bootstrap.js';
import { useModalFocus } from '../FocusContext.js';
import FilterPicker, { PickerItem } from '../components/FilterPicker.js';
import DevModal from './DevModal.js';

type Phase = 'loading' | 'picking' | 'creating' | 'dev-choice' | 'error';

interface Props {
  ctx: WorkspaceContext;
  onDone: () => void;
  onCancel: () => void;
}

export default function BranchPickerModal({ ctx, onDone, onCancel }: Props) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [items, setItems] = useState<PickerItem[]>([]);
  const [branch, setBranch] = useState('');
  const [wtPath, setWtPath] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const ready = useModalFocus();

  useInput((_input, key) => {
    if (!ready.current) return;
    if (phase === 'error') { onCancel(); }
  });

  useEffect(() => { load(); }, []);

  async function load() {
    try {
      const [branches, worktrees] = await Promise.all([
        listRemoteBranches(ctx.baseRepoPath),
        listWorktrees(ctx.baseRepoPath),
      ]);
      const checkedOut = new Set(worktrees.map(wt => wt.branch));
      setItems(
        branches
          .filter(b => !checkedOut.has(b.name))
          .map(b => ({ value: b.name, label: b.name, hint: b.date })),
      );
      setPhase('picking');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setPhase('error');
    }
  }

  async function handleSelect(item: PickerItem) {
    const dest = path.join(ctx.workspaceRoot, item.value);
    setBranch(item.value);
    setWtPath(dest);
    setPhase('creating');
    try {
      await fetchBranch(ctx.baseRepoPath, item.value);
      await addWorktree(ctx.baseRepoPath, item.value, dest);
      await runBootstrap(dest, ctx.localDir);
      setPhase('dev-choice');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setPhase('error');
    }
  }

  if (phase === 'loading') {
    return (
      <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={72}>
        <Spinner label="Loading branches…" />
      </Box>
    );
  }

  if (phase === 'picking') {
    return (
      <FilterPicker
        title="Checkout PR branch"
        items={items}
        onSelect={handleSelect}
        onCancel={onCancel}
        emptyMessage="No remote branches available"
      />
    );
  }

  if (phase === 'creating') {
    return (
      <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={72}>
        <Spinner label={`Fetching + creating: ${branch}…`} />
      </Box>
    );
  }

  if (phase === 'dev-choice') {
    return (
      <DevModal wtPath={wtPath} localDir={ctx.localDir} onDone={onDone} onCancel={onDone} />
    );
  }

  return (
    <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={72}>
      <StatusMessage variant="error">{errorMsg}</StatusMessage>
      <Text dimColor>Press any key to dismiss</Text>
    </Box>
  );
}
