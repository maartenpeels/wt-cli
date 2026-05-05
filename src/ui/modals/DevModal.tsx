import React, { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { TextInput, StatusMessage, Spinner } from '@inkjs/ui';
import { openTmux, openCmux } from '../../lib/multiplexer.js';
import { loadConfig } from '../../lib/config.js';
import { useModalFocus } from '../FocusContext.js';

type Phase = 'choice' | 'opening' | 'error';

interface Props {
  wtPath: string;
  localDir: string;
  onDone: () => void;
  onCancel: () => void;
}

export default function DevModal({ wtPath, localDir, onDone, onCancel }: Props) {
  const [phase, setPhase] = useState<Phase>('choice');
  const [errorMsg, setErrorMsg] = useState('');
  const ready = useModalFocus();

  useInput((input, key) => {
    if (!ready.current) return;
    if (phase === 'choice' && key.escape) { onCancel(); return; }
    if (phase === 'error') { onCancel(); return; }
  });

  async function handleChoice(value: string) {
    const v = value.trim().toLowerCase();
    if (v === '' || v === 'n') { onCancel(); return; }
    if (v !== 'c' && v !== 't') return;

    setPhase('opening');
    try {
      const { ai_cmd } = loadConfig(localDir);
      if (v === 'c') await openCmux(wtPath, ai_cmd);
      else await openTmux(wtPath, ai_cmd);
      onDone();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setPhase('error');
    }
  }

  if (phase === 'choice') {
    return (
      <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={60}>
        <Text bold>Open dev session</Text>
        <Text dimColor>{wtPath}</Text>
        <Text> </Text>
        <Text>Open in [<Text color="yellow">c</Text>]mux / [<Text color="yellow">t</Text>]mux / [<Text color="yellow">N</Text>]o: </Text>
        <TextInput placeholder="c/t/N" onSubmit={handleChoice} />
      </Box>
    );
  }

  if (phase === 'opening') {
    return (
      <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={60}>
        <Spinner label="Opening dev session…" />
      </Box>
    );
  }

  return (
    <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={60}>
      <StatusMessage variant="error">{errorMsg}</StatusMessage>
      <Text dimColor>Press any key to dismiss</Text>
    </Box>
  );
}
