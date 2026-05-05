import React, { useEffect, useState } from 'react';
import { Box, Text, useApp } from 'ink';
import { StatusMessage, Spinner } from '@inkjs/ui';
import path from 'path';
import { getWorkspaceContext } from '../lib/workspace.js';
import { addWorktree, fetchBranch } from '../lib/git.js';
import { runBootstrap } from '../lib/bootstrap.js';
import DevModal from '../ui/modals/DevModal.js';

type Phase = 'creating' | 'bootstrapping' | 'dev-choice' | 'done' | 'error';

function addLine(setter: React.Dispatch<React.SetStateAction<string[]>>) {
  return (line: string) => setter((prev) => [...prev, line]);
}

interface Props {
  branch: string;
  fetchFirst?: boolean;
}

export default function AddCommand({ branch, fetchFirst = false }: Props) {
  const { exit } = useApp();
  const [phase, setPhase] = useState<Phase>('creating');
  const [wtPath, setWtPath] = useState('');
  const [localDir, setLocalDir] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [outputLines, setOutputLines] = useState<string[]>([]);
  const [spinnerLabel, setSpinnerLabel] = useState('');

  useEffect(() => {
    run();
  }, []);

  async function run() {
    try {
      const ctx = await getWorkspaceContext();
      const dest = path.join(ctx.workspaceRoot, branch);
      setWtPath(dest);
      setLocalDir(ctx.localDir);

      const push = addLine(setOutputLines);

      if (fetchFirst) {
        setSpinnerLabel(`Fetching ${branch}…`);
        await fetchBranch(ctx.baseRepoPath, branch, push);
      }

      setSpinnerLabel(`Creating worktree: ${branch}…`);
      await addWorktree(ctx.baseRepoPath, branch, dest, push);

      setSpinnerLabel('Running bootstrap…');
      setPhase('bootstrapping');
      await runBootstrap(dest, ctx.localDir, push);

      setPhase('dev-choice');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setPhase('error');
    }
  }

  if (phase === 'creating' || phase === 'bootstrapping') {
    return (
      <Box flexDirection="column">
        {outputLines.map((l, i) => <Text key={i} dimColor>{l}</Text>)}
        <Spinner label={spinnerLabel || (fetchFirst ? `Fetching + creating: ${branch}…` : `Creating worktree: ${branch}…`)} />
      </Box>
    );
  }

  if (phase === 'dev-choice') {
    return (
      <DevModal
        wtPath={wtPath}
        localDir={localDir}
        onDone={() => { setPhase('done'); exit(); }}
        onCancel={() => { setPhase('done'); exit(); }}
      />
    );
  }

  if (phase === 'error') {
    return <StatusMessage variant="error">{errorMsg}</StatusMessage>;
  }

  return null;
}
