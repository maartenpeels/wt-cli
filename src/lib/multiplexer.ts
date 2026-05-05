import { execa } from 'execa';
import path from 'path';

const CMUX_BIN = process.env['CMUX_BIN'] ?? '/Applications/cmux.app/Contents/Resources/bin/cmux';
const DEFAULT_AI_CMD = process.env['WT_AI_CMD'] ?? 'claude-rts';

async function cmux(...args: string[]): Promise<string> {
  const { stdout } = await execa(CMUX_BIN, args).catch((e) => {
    const out = (e.stderr ?? '') + (e.stdout ?? '');
    if (/access denied|only processes|broken pipe/i.test(out)) {
      throw new Error(
        'cmux socket access denied.\n  Fix: cmux → Settings → API/Socket → set mode to "Allow All"'
      );
    }
    throw e;
  });
  return stdout;
}

function extractRef(output: string): string {
  const match = output.match(/(workspace|surface|pane):\d+/);
  if (!match) throw new Error(`Could not extract ref from cmux output: ${output}`);
  return match[0]!;
}

export async function openCmux(wtPath: string, aiCmd?: string): Promise<void> {
  const mainWt = (await execa('git', ['-C', wtPath, 'worktree', 'list', '--porcelain'])).stdout
    .split('\n')
    .find((l) => l.startsWith('worktree '))
    ?.slice('worktree '.length) ?? wtPath;

  const repoName = path.basename(mainWt);
  const branch = await execa('git', ['-C', wtPath, 'rev-parse', '--abbrev-ref', 'HEAD'])
    .then((r) => r.stdout.trim())
    .catch(() => path.basename(wtPath));
  const name = `${repoName} > ${branch}`;
  const tmuxSession = path.basename(wtPath).replace(/\./g, '-');

  const ws = extractRef(await cmux('new-workspace', '--name', name, '--cwd', wtPath));

  const surfacesOut = await cmux('list-pane-surfaces', '--workspace', ws);
  const sNvim = extractRef(surfacesOut.split('\n')[0] ?? '');
  const sGit = extractRef(await cmux('new-surface', '--workspace', ws));
  const sShell = extractRef(await cmux('new-surface', '--workspace', ws));
  const sAi = extractRef(await cmux('new-surface', '--workspace', ws));

  await cmux('rename-tab', '--workspace', ws, '--surface', sNvim, 'nvim');
  await cmux('rename-tab', '--workspace', ws, '--surface', sGit, 'git');
  await cmux('rename-tab', '--workspace', ws, '--surface', sShell, 'shell');
  await cmux('rename-tab', '--workspace', ws, '--surface', sAi, 'ai');

  await cmux('send', '--workspace', ws, '--surface', sNvim, 'nvim .');
  await cmux('send-key', '--workspace', ws, '--surface', sNvim, 'Enter');

  await cmux('send', '--workspace', ws, '--surface', sGit, 'lazygit');
  await cmux('send-key', '--workspace', ws, '--surface', sGit, 'Enter');

  await cmux('send', '--workspace', ws, '--surface', sShell, `tmux new-session -A -s "${tmuxSession}" -c "${wtPath}"`);
  await cmux('send-key', '--workspace', ws, '--surface', sShell, 'Enter');

  await cmux('send', '--workspace', ws, '--surface', sAi, aiCmd ?? DEFAULT_AI_CMD);
  await cmux('send-key', '--workspace', ws, '--surface', sAi, 'Enter');
}

export async function openTmux(wtPath: string, aiCmd?: string): Promise<void> {
  const session = path.basename(wtPath).replace(/\./g, '-');

  const alreadyExists = await execa('tmux', ['has-session', '-t', session])
    .then(() => true)
    .catch(() => false);

  if (alreadyExists) {
    await attachTmux(session);
    return;
  }

  await execa('tmux', ['new-session', '-d', '-s', session, '-c', wtPath, '-n', 'nvim']);
  await execa('tmux', ['send-keys', '-t', `${session}:nvim`, 'nvim .', 'Enter']);

  await execa('tmux', ['new-window', '-t', session, '-n', 'git', '-c', wtPath]);
  await execa('tmux', ['send-keys', '-t', `${session}:git`, 'lazygit', 'Enter']);

  await execa('tmux', ['new-window', '-t', session, '-n', 'shell', '-c', wtPath]);

  await execa('tmux', ['new-window', '-t', session, '-n', 'ai', '-c', wtPath]);
  await execa('tmux', ['send-keys', '-t', `${session}:ai`, aiCmd ?? DEFAULT_AI_CMD, 'Enter']);

  await execa('tmux', ['select-window', '-t', `${session}:nvim`]);
  await attachTmux(session);
}

async function attachTmux(session: string): Promise<void> {
  if (process.env['TMUX']) {
    await execa('tmux', ['switch-client', '-t', session], { stdio: 'inherit' });
  } else {
    await execa('tmux', ['attach-session', '-t', session], { stdio: 'inherit' });
  }
}

export async function killTmuxSession(wtPath: string): Promise<void> {
  const session = path.basename(wtPath).replace(/\./g, '-');
  const exists = await execa('tmux', ['has-session', '-t', session])
    .then(() => true)
    .catch(() => false);
  if (exists) {
    await execa('tmux', ['kill-session', '-t', session]).catch(() => {});
  }
}

export async function killCmuxWorkspace(repoName: string, branch: string): Promise<void> {
  const name = `${repoName} > ${branch}`;
  try {
    const list = await cmux('list-workspaces');
    const match = list.split('\n').find((l) => l.includes(name));
    if (!match) return;
    const wsRef = match.match(/(workspace:\d+)/)?.[1];
    if (wsRef) await cmux('close-workspace', '--workspace', wsRef);
  } catch {
    // cmux not running or workspace already gone — ignore
  }
}

export async function hasActiveSession(wtPath: string): Promise<'tmux' | 'cmux' | null> {
  const session = path.basename(wtPath).replace(/\./g, '-');
  const tmuxActive = await execa('tmux', ['has-session', '-t', session])
    .then(() => true)
    .catch(() => false);
  if (tmuxActive) return 'tmux';

  try {
    const list = await cmux('list-workspaces');
    const repoName = path.basename(
      (await execa('git', ['-C', wtPath, 'worktree', 'list', '--porcelain']))
        .stdout.split('\n').find((l) => l.startsWith('worktree '))?.slice('worktree '.length) ?? wtPath
    );
    const branch = await execa('git', ['-C', wtPath, 'rev-parse', '--abbrev-ref', 'HEAD'])
      .then((r) => r.stdout.trim())
      .catch(() => path.basename(wtPath));
    const name = `${repoName} > ${branch}`;
    if (list.includes(name)) return 'cmux';
  } catch {
    // cmux not available or not running
  }

  return null;
}
