import React, { useEffect, useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { Spinner, StatusMessage } from '@inkjs/ui';
import path from 'path';
import { WorkspaceContext } from '../../lib/workspace.js';
import { addWorktree, setBranchDescription } from '../../lib/git.js';
import { runBootstrap } from '../../lib/bootstrap.js';
import { loadConfig } from '../../lib/config.js';
import { listAzureWorkItems, slugifyWorkItem, AzureWorkItem } from '../../lib/azure.js';
import { useModalFocus } from '../FocusContext.js';
import FilterPicker, { PickerItem } from '../components/FilterPicker.js';
import DevModal from './DevModal.js';

const FREE_TEXT_VALUE = '__free__';

type Phase = 'picking' | 'branch-confirm' | 'creating' | 'dev-choice' | 'error';

interface Props {
  ctx: WorkspaceContext;
  onDone: () => void;
  onCancel: () => void;
}

export default function IssuePickerModal({ ctx, onDone, onCancel }: Props) {
  const [phase, setPhase] = useState<Phase>('picking');
  const [items, setItems] = useState<PickerItem[]>([{ value: FREE_TEXT_VALUE, label: '↩  Type a branch name…' }]);
  const [workItemMap, setWorkItemMap] = useState<Map<number, AzureWorkItem>>(new Map());
  const [azureLoading, setAzureLoading] = useState(false);
  const [branchInput, setBranchInput] = useState('');
  const [selectedDescription, setSelectedDescription] = useState('');
  const [wtPath, setWtPath] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const ready = useModalFocus();

  const config = loadConfig(ctx.localDir);
  const azureConfigured = !!config.azure?.org && !!config.azure?.project;

  useInput((input, key) => {
    if (!ready.current) return;
    if (phase === 'branch-confirm') {
      if (key.escape) { setPhase('picking'); return; }
      if (key.return) {
        const trimmed = branchInput.trim();
        if (trimmed) handleCreateWorktree(trimmed);
        return;
      }
      if (key.backspace || key.delete) { setBranchInput(b => b.slice(0, -1)); return; }
      if (input.length === 1 && input >= ' ' && !key.ctrl && !key.meta) {
        setBranchInput(b => b + input);
      }
    }
    if (phase === 'error') { onCancel(); }
  });

  useEffect(() => {
    if (!azureConfigured) return;
    setAzureLoading(true);
    listAzureWorkItems(config.azure!)
      .then(items => {
        const map = new Map<number, AzureWorkItem>();
        items.forEach(i => map.set(i.id, i));
        setWorkItemMap(map);
        setItems([
          { value: FREE_TEXT_VALUE, label: '↩  Type a branch name…' },
          ...items.map(workItemToPickerItem),
        ]);
      })
      .catch(() => { /* azure unavailable — free-text still works */ })
      .finally(() => setAzureLoading(false));
  }, []);

  function workItemToPickerItem(item: AzureWorkItem): PickerItem {
    const title = item.title.length > 58 ? item.title.slice(0, 55) + '…' : item.title;
    return { value: String(item.id), label: `${String(item.id).padEnd(8)}${title}` };
  }

  function handlePickerSelect(item: PickerItem) {
    if (item.value === FREE_TEXT_VALUE) {
      setBranchInput('');
      setSelectedDescription('');
      setPhase('branch-confirm');
      return;
    }
    const workItem = workItemMap.get(Number(item.value));
    setBranchInput(workItem ? slugifyWorkItem(workItem.id, workItem.title) : item.value.toLowerCase());
    setSelectedDescription(workItem ? workItem.title : '');
    setPhase('branch-confirm');
  }

  async function handleCreateWorktree(branch: string) {
    const dest = path.join(ctx.workspaceRoot, branch);
    setWtPath(dest);
    setPhase('creating');
    try {
      await addWorktree(ctx.baseRepoPath, branch, dest);
      if (selectedDescription) {
        await setBranchDescription(ctx.baseRepoPath, branch, selectedDescription);
      }
      await runBootstrap(dest, ctx.localDir);
      setPhase('dev-choice');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setPhase('error');
    }
  }

  if (phase === 'picking') {
    const note = !azureConfigured
      ? 'Azure not configured — add azure: { org, project } to wt.yaml'
      : azureLoading
        ? 'Loading Azure work items…'
        : undefined;
    return (
      <FilterPicker
        title="Add worktree"
        note={note}
        items={items}
        onSelect={handlePickerSelect}
        onCancel={onCancel}
      />
    );
  }

  if (phase === 'branch-confirm') {
    return (
      <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={72}>
        <Text bold>Add worktree</Text>
        <Text> </Text>
        <Text dimColor>Branch name:</Text>
        <Box>
          <Text color="cyan">{branchInput}</Text>
          <Text color="cyan" bold>█</Text>
        </Box>
        <Text> </Text>
        <Text dimColor>Edit · Enter to confirm · Esc to go back</Text>
      </Box>
    );
  }

  if (phase === 'creating') {
    return (
      <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={72}>
        <Spinner label={`Creating worktree: ${branchInput}…`} />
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
