import React, { useEffect, useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { useModalFocus } from '../FocusContext.js';

export interface PickerItem {
  value: string;
  label: string;
  hint?: string;
  separator?: boolean;
}

interface Props {
  title: string;
  note?: string;
  items: PickerItem[];
  onSelect: (item: PickerItem) => void;
  onCancel: () => void;
  emptyMessage?: string;
}

const MAX_VISIBLE = 15;

export default function FilterPicker({ title, note, items, onSelect, onCancel, emptyMessage = 'No matches' }: Props) {
  const [filter, setFilter] = useState('');
  const [index, setIndex] = useState(0);
  const ready = useModalFocus();

  const filtered = filter
    ? items.filter(item => item.separator || item.label.toLowerCase().includes(filter.toLowerCase()))
    : items;

  useEffect(() => {
    const fi = filtered.findIndex(item => !item.separator);
    setIndex(fi >= 0 ? fi : 0);
  }, [filter, items.length]);

  useInput((input, key) => {
    if (!ready.current) return;
    if (key.escape) { onCancel(); return; }
    if (key.upArrow) {
      setIndex(i => {
        for (let j = i - 1; j >= 0; j--) {
          if (!filtered[j]!.separator) return j;
        }
        return i;
      });
      return;
    }
    if (key.downArrow) {
      setIndex(i => {
        for (let j = i + 1; j < filtered.length; j++) {
          if (!filtered[j]!.separator) return j;
        }
        return i;
      });
      return;
    }
    if (key.return) {
      const item = filtered[index];
      if (item && !item.separator) onSelect(item);
      return;
    }
    if (key.backspace || key.delete) { setFilter(f => f.slice(0, -1)); return; }
    if (input.length === 1 && input >= ' ' && !key.ctrl && !key.meta) {
      setFilter(f => f + input);
    }
  });

  const selectableCount = filtered.filter(i => !i.separator).length;
  const visibleStart = Math.max(0, Math.min(
    index - Math.floor(MAX_VISIBLE / 2),
    filtered.length - MAX_VISIBLE,
  ));
  const visible = filtered.slice(visibleStart, visibleStart + MAX_VISIBLE);

  return (
    <Box flexDirection="column" borderStyle="round" paddingX={2} paddingY={1} width={72}>
      <Text bold>{title}</Text>
      {note && <Text dimColor>{note}</Text>}
      <Text> </Text>
      <Box>
        <Text dimColor>Filter: </Text>
        <Text color="cyan">{filter}</Text>
        <Text color="cyan" bold>█</Text>
      </Box>
      <Text> </Text>
      {selectableCount === 0 ? (
        <Text dimColor>{emptyMessage}</Text>
      ) : (
        visible.map((item, i) => {
          const absIndex = visibleStart + i;
          const isSelected = absIndex === index;
          if (item.separator) {
            return <Text key={item.value} dimColor>  {item.label}</Text>;
          }
          return (
            <Box key={item.value}>
              <Text color={isSelected ? 'cyan' : undefined} bold={isSelected}>
                {isSelected ? '▶ ' : '  '}{item.label}
              </Text>
              {item.hint ? <Text dimColor>  {item.hint}</Text> : null}
            </Box>
          );
        })
      )}
      <Text> </Text>
      <Text dimColor>↑↓ navigate · type to filter · Enter select · Esc cancel</Text>
    </Box>
  );
}
