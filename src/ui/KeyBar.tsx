import React from 'react';
import { Box, Text } from 'ink';
import { AppView } from './App.js';

interface Props {
  view: AppView;
  hasLocalDir: boolean;
}

function Key({ k, label }: { k: string; label: string }) {
  return (
    <Text>
      <Text color="yellow">{k}</Text>
      <Text dimColor> {label}  </Text>
    </Text>
  );
}

export default function KeyBar({ view, hasLocalDir }: Props) {
  if (view !== 'list') {
    return (
      <Box borderStyle="single" borderTop paddingX={1}>
        <Key k="Esc" label="cancel" />
        <Key k="Enter" label="confirm" />
      </Box>
    );
  }

  return (
    <Box borderStyle="single" borderTop paddingX={1}>
      <Key k="a" label="add" />
      <Key k="p" label="pr" />
      <Key k="d" label="delete" />
      <Key k="o" label="open dev" />
      {!hasLocalDir && <Key k="s" label="setup" />}
      <Key k="q" label="quit" />
    </Box>
  );
}
