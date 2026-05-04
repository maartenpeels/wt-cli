import React, { useState, useEffect } from 'react';
import { Box, Text, useInput } from 'ink';
import { StatusMessage, Spinner } from '@inkjs/ui';
import path from 'path';
import { WorkspaceContext } from '../../lib/workspace.js';
import { scaffoldLocalRepo } from '../../lib/scaffold.js';
import { useModalFocus } from '../FocusContext.js';

type Phase = 'running' | 'done' | 'error';

interface Props {
  ctx: WorkspaceContext;
  onDone: () => void;
}

export default function SetupModal({ ctx, onDone }: Props) {
  const [phase, setPhase] = useState<Phase>('running');
  const [errorMsg, setErrorMsg] = useState('');
  const [lines, setLines] = useState<string[]>([]);
  const ready = useModalFocus();

  useEffect(() => { run(); }, []);

  useInput((_input, _key) => {
    if (!ready.current) return;
    if (phase === 'done' || phase === 'error') { onDone(); }
  });

  async function run() {
    const projectName = path.basename(ctx.baseRepoPath);
    try {
      await scaffoldLocalRepo(ctx.localDir, projectName, (line) =>
        setLines((prev) => [...prev, line])
      );
      setPhase('done');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setPhase('error');
    }
  }

  return (
    <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={70}>
      <Text bold>Setup -local repo</Text>
      <Text> </Text>
      {lines.map((l, i) => <Text key={i}>{l}</Text>)}
      {phase === 'running' && <Spinner label="Running…" />}
      {phase === 'done' && (
        <>
          <StatusMessage variant="success">Done!</StatusMessage>
          <Text> </Text>
          <Text dimColor>Next: edit <Text color="cyan">{ctx.localDir}/local/bin/bootstrap</Text></Text>
          <Text dimColor>Then: <Text color="cyan">wt add {'<branch>'}</Text> to create a worktree</Text>
          <Text> </Text>
          <Text dimColor>Press any key to return</Text>
        </>
      )}
      {phase === 'error' && <StatusMessage variant="error">{errorMsg}</StatusMessage>}
    </Box>
  );
}
