import React, { useEffect, useState } from 'react';
import { Box, Text, useApp } from 'ink';
import { StatusMessage, Spinner } from '@inkjs/ui';
import path from 'path';
import { getWorkspaceContext } from '../lib/workspace.js';
import { addWorktree, fetchBranch } from '../lib/git.js';
import { runBootstrap } from '../lib/bootstrap.js';
import DevModal from '../ui/modals/DevModal.js';

type Phase = 'creating' | 'dev-choice' | 'done' | 'error';

interface Props {
  branch: string;
  fetchFirst?: boolean;
}

export default function AddCommand({ branch, fetchFirst = false }: Props) {
  const { exit } = useApp();
  const [phase, setPhase] = useState<Phase>('creating');
  const [wtPath, setWtPath] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    run();
  }, []);

  async function run() {
    try {
      const ctx = await getWorkspaceContext();
      const dest = path.join(ctx.workspaceRoot, branch);
      setWtPath(dest);

      if (fetchFirst) await fetchBranch(ctx.baseRepoPath, branch);
      await addWorktree(ctx.baseRepoPath, branch, dest);
      await runBootstrap(dest, ctx.localDir);
      setPhase('dev-choice');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setPhase('error');
    }
  }

  if (phase === 'creating') {
    return <Spinner label={fetchFirst ? `Fetching + creating: ${branch}…` : `Creating worktree: ${branch}…`} />;
  }

  if (phase === 'dev-choice') {
    return (
      <DevModal
        wtPath={wtPath}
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
