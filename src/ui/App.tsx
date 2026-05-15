import React, { useEffect, useState } from 'react';
import { Box, Text, useApp, useInput, useStdout } from 'ink';
import { FocusProvider, useAppHasFocus, useIsModalActiveRef } from './FocusContext.js';
import path from 'path';
import WorktreeList from './WorktreeList.js';
import WorktreeDetail from './WorktreeDetail.js';
import KeyBar from './KeyBar.js';
import DevModal from './modals/DevModal.js';
import DeleteModal from './modals/DeleteModal.js';
import SetupModal from './modals/SetupModal.js';
import BranchPickerModal from './modals/BranchPickerModal.js';
import IssuePickerModal from './modals/IssuePickerModal.js';
import { getWorkspaceContext, WorkspaceContext } from '../lib/workspace.js';
import { listWorktrees, getWorktreeStatus, getBranchDescription, WorktreeWithStatus } from '../lib/git.js';
import { hasActiveSession } from '../lib/multiplexer.js';
import fs from 'fs';

export type AppView = 'list' | 'add' | 'pr' | 'dev' | 'delete' | 'setup';

export default function App() {
  return <FocusProvider><AppInner /></FocusProvider>;
}

function AppInner() {
  const { exit } = useApp();
  const { stdout } = useStdout();
  const cols = stdout?.columns ?? 120;
  const rows = stdout?.rows ?? 30;

  const [ctx, setCtx] = useState<WorkspaceContext | null>(null);
  const [worktrees, setWorktrees] = useState<WorktreeWithStatus[]>([]);
  const [sessions, setSessions] = useState<Record<string, 'tmux' | 'cmux' | null>>({});
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [view, setView] = useState<AppView>('list');
  const [modalWorktree, setModalWorktree] = useState<WorktreeWithStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Alternate screen + hide cursor
  useEffect(() => {
    stdout?.write('\x1b[?1049h');
    stdout?.write('\x1b[?25l');
    return () => {
      stdout?.write('\x1b[?25h');
      stdout?.write('\x1b[?1049l');
    };
  }, [stdout]);

  async function refresh(context?: WorkspaceContext) {
    const c = context ?? ctx;
    if (!c) return;
    try {
      const wts = await listWorktrees(c.baseRepoPath);
      const withStatus = await Promise.all(
        wts.map(async (wt) => ({
          ...wt,
          status: await getWorktreeStatus(wt.path),
          description: await getBranchDescription(c.baseRepoPath, wt.branch),
        }))
      );
      const sessionMap: Record<string, 'tmux' | 'cmux' | null> = {};
      for (const wt of withStatus) {
        sessionMap[wt.path] = await hasActiveSession(wt.path);
      }
      setWorktrees(withStatus);
      setSessions(sessionMap);
      setSelectedIndex((i) => Math.min(i, withStatus.length - 1));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  // Initial load
  useEffect(() => {
    getWorkspaceContext()
      .then((c) => {
        setCtx(c);
        return refresh(c);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const isModalActiveRef = useIsModalActiveRef();

  // 5s poll — skipped while any modal is active to avoid git calls on paths
  // that may be mid-removal.
  useEffect(() => {
    if (!ctx) return;
    const id = setInterval(() => { if (!isModalActiveRef.current) refresh(); }, 5000);
    return () => clearInterval(id);
  }, [ctx]);

  const appHasFocus = useAppHasFocus();
  useInput((input, key) => {
    if (!appHasFocus) return;
    if (input === 'q') { exit(); return; }
    if (key.upArrow) { setSelectedIndex((i) => Math.max(0, i - 1)); return; }
    if (key.downArrow) { setSelectedIndex((i) => Math.min(worktrees.length - 1, i + 1)); return; }
    if (input === 'a') { setView('add'); return; }
    if (input === 'p') { setView('pr'); return; }
    if (input === 'd' && worktrees[selectedIndex] && !worktrees[selectedIndex]!.isMain) { setModalWorktree(worktrees[selectedIndex]!); setView('delete'); return; }
    if ((input === 'o' || key.return) && worktrees[selectedIndex]) { setView('dev'); return; }
    if (input === 's' && ctx && !fs.existsSync(ctx.localDir)) { setView('setup'); return; }
  });

  const hasLocalDir = ctx ? fs.existsSync(ctx.localDir) : true;
  const selected = worktrees[selectedIndex] ?? null;

  if (error) {
    return (
      <Box flexDirection="column" width={cols} height={rows} justifyContent="center" alignItems="center">
        <Text color="red">Error: {error}</Text>
        <Text dimColor>Press q to quit</Text>
      </Box>
    );
  }

  const leftWidth = Math.floor(cols * 0.35);

  return (
    <Box flexDirection="column" width={cols} height={rows}>
      {/* Header */}
      <Box paddingX={1}>
        <Text bold color="cyan"> wt </Text>
        <Text dimColor> › </Text>
        <Text bold>{ctx ? path.basename(ctx.baseRepoPath) : '…'}</Text>
      </Box>

      {/* Panels or Modal */}
      {view === 'list' ? (
        <Box flexGrow={1} flexDirection="row">
          <Box width={leftWidth} borderStyle="single" flexDirection="column" overflow="hidden">
            <WorktreeList worktrees={worktrees} selectedIndex={selectedIndex} />
          </Box>
          <Box flexGrow={1} borderStyle="single" flexDirection="column" overflow="hidden">
            <WorktreeDetail worktree={selected} session={selected ? sessions[selected.path] ?? null : null} />
          </Box>
        </Box>
      ) : (
        <Box flexGrow={1} alignItems="center" justifyContent="center">
          {view === 'add' && ctx && (
            <IssuePickerModal
              ctx={ctx}
              onDone={() => { refresh(); setView('list'); }}
              onCancel={() => setView('list')}
            />
          )}
          {view === 'pr' && ctx && (
            <BranchPickerModal
              ctx={ctx}
              onDone={() => { refresh(); setView('list'); }}
              onCancel={() => setView('list')}
            />
          )}
          {view === 'dev' && selected && ctx && (
            <DevModal
              wtPath={selected.path}
              localDir={ctx.localDir}
              onDone={() => setView('list')}
              onCancel={() => setView('list')}
            />
          )}
          {view === 'delete' && modalWorktree && ctx && (
            <DeleteModal
              worktree={modalWorktree}
              ctx={ctx}
              onDone={() => { refresh(); setView('list'); }}
              onCancel={() => setView('list')}
            />
          )}
          {view === 'setup' && ctx && (
            <SetupModal
              ctx={ctx}
              onDone={() => { refresh(); setView('list'); }}
            />
          )}
        </Box>
      )}

      <KeyBar view={view} hasLocalDir={hasLocalDir} />
    </Box>
  );
}
