import React, { useEffect, useState } from 'react';
import { Box, Text } from 'ink';
import { Spinner } from '@inkjs/ui';
import { WorktreeWithStatus, getStatusShort } from '../lib/git.js';

interface Props {
  worktree: WorktreeWithStatus | null;
  session: 'tmux' | 'cmux' | null;
}

export default function WorktreeDetail({ worktree, session }: Props) {
  const [statusLines, setStatusLines] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!worktree) { setStatusLines([]); return; }
    setLoading(true);
    getStatusShort(worktree.path)
      .then((out) => setStatusLines(out.trim().split('\n').filter(Boolean)))
      .catch(() => setStatusLines(['(error reading status)']))
      .finally(() => setLoading(false));
  }, [worktree?.path]);

  if (!worktree) {
    return <Box paddingX={1}><Text dimColor>No worktree selected</Text></Box>;
  }

  const homeDir = process.env['HOME'] ?? '';
  const displayPath = worktree.path.startsWith(homeDir)
    ? '~' + worktree.path.slice(homeDir.length)
    : worktree.path;

  return (
    <Box flexDirection="column" paddingX={1}>
      <Text bold underline>Status: {worktree.branch}</Text>
      <Text dimColor>{'─'.repeat(30)}</Text>

      {loading ? (
        <Spinner label="Loading status..." />
      ) : statusLines.length > 0 ? (
        statusLines.map((line, i) => {
          const flag = line.slice(0, 2);
          const file = line.slice(3);
          const color = flag.trim().startsWith('?') ? 'blue' : flag.trim() ? 'yellow' : undefined;
          return (
            <Text key={i}>
              <Text color={color as any}>{flag}</Text>
              <Text> {file}</Text>
            </Text>
          );
        })
      ) : (
        <Text color="green">nothing to commit, working tree clean</Text>
      )}

      <Text> </Text>
      <Text>Branch:  <Text color="cyan">{worktree.branch}</Text></Text>
      {worktree.description && (
        <Text>         <Text dimColor>{worktree.description}</Text></Text>
      )}
      <Text>Path:    <Text dimColor>{displayPath}</Text></Text>
      <Text>Session: <Text color={session ? 'green' : 'gray'}>{session ?? 'none'}</Text></Text>
    </Box>
  );
}
