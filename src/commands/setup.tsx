import React, { useEffect, useState } from 'react';
import { Box, Text, useApp } from 'ink';
import { StatusMessage, Spinner } from '@inkjs/ui';
import path from 'path';
import { getWorkspaceContext } from '../lib/workspace.js';
import { scaffoldLocalRepo } from '../lib/scaffold.js';

type Phase = 'running' | 'done' | 'error';

export default function SetupCommand() {
  const { exit } = useApp();
  const [phase, setPhase] = useState<Phase>('running');
  const [errorMsg, setErrorMsg] = useState('');
  const [lines, setLines] = useState<string[]>([]);

  useEffect(() => { run(); }, []);

  useEffect(() => {
    if (phase === 'done' || phase === 'error') (setImmediate as any)(() => exit());
  }, [phase]);

  async function run() {
    try {
      const ctx = await getWorkspaceContext();
      const projectName = path.basename(ctx.baseRepoPath);

      await scaffoldLocalRepo(ctx.localDir, projectName, (line) =>
        setLines((prev) => [...prev, line])
      );

      setLines((prev) => [
        ...prev,
        '',
        'Next steps:',
        `  1. Edit ${ctx.localDir}/local/bin/bootstrap`,
        '  2. Run: wt add <branch>',
      ]);
      setPhase('done');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setPhase('error');
    }
  }

  return (
    <Box flexDirection="column">
      {lines.map((l, i) => <Text key={i}>{l}</Text>)}
      {phase === 'running' && <Spinner label="Running setup…" />}
      {phase === 'error' && <StatusMessage variant="error">{errorMsg}</StatusMessage>}
    </Box>
  );
}
