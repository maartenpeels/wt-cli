import React from 'react';
import { Box, Text } from 'ink';
import { WorktreeWithStatus } from '../lib/git.js';

interface Props {
  worktrees: WorktreeWithStatus[];
  selectedIndex: number;
}

function statusBadge(status: WorktreeWithStatus['status']): { text: string; color: string } {
  if (status.dirty && status.untracked > 0) return { text: `dirty+${status.untracked}`, color: 'red' };
  if (status.dirty) return { text: 'dirty', color: 'yellow' };
  if (status.untracked > 0) return { text: `${status.untracked} untrack`, color: 'yellow' };
  return { text: 'clean', color: 'green' };
}

export default function WorktreeList({ worktrees, selectedIndex }: Props) {
  return (
    <Box flexDirection="column" paddingX={1}>
      <Text bold underline>Worktrees</Text>
      <Text dimColor>{'─'.repeat(22)}</Text>
      {worktrees.map((wt, i) => {
        const badge = statusBadge(wt.status);
        const isSelected = i === selectedIndex;
        const label = wt.isMain ? `${wt.branch} (MAIN)` : wt.branch;
        const desc = wt.description ?? '';

        return (
          <Box key={wt.path} flexDirection="column">
            <Box>
              <Text color={isSelected ? 'cyan' : undefined} bold={isSelected}>
                {isSelected ? '▶ ' : '  '}
                {label.padEnd(24)}
              </Text>
              <Text color={badge.color as any} dimColor={!isSelected}>
                {badge.text}
              </Text>
            </Box>
            {desc ? (
              <Text dimColor>
                {'   '}{desc.length > 28 ? desc.slice(0, 25) + '…' : desc}
              </Text>
            ) : null}
          </Box>
        );
      })}
      {worktrees.length === 0 && <Text dimColor>  No worktrees found</Text>}
    </Box>
  );
}
