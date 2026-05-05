import { execa } from 'execa';
import fs from 'fs';
import path from 'path';

const BOOTSTRAP_SCRIPT = `\
#!/usr/bin/env bash
set -e

WT_PATH="\${1:?Usage: bootstrap <worktree-path>}"
cd "$WT_PATH"

echo "=== Bootstrap: $WT_PATH ==="

# Symlink files from the -local repo into this worktree using stow.
# Any file you add to the root of the -local repo will be linked here.
stow --dir="$(dirname "$0")/../.." --target="$WT_PATH" --restow .

# Add project-specific steps below, for example:
#
# echo "Installing dependencies..."
# npm install
#
# echo "Trusting mise config..."
# mise trust

echo "Done."
`;

const STOW_IGNORE = `\
^\\.git$
^\\.stow-local-ignore$
^local$
^README.*$
^wt\\.yaml$
`;

const WT_CONFIG = `\
# wt configuration for this project.
# This file lives in the -local repo and is not committed to the main project.

# Command to run in the AI pane when opening a dev session.
# ai_cmd: claude

# Azure Boards — enables work item picker in 'wt add' / TUI 'a' key.
# Requires: az login && az extension add --name azure-devops
#
# azure:
#   org: https://dev.azure.com/MyOrg
#   project: MyProject
#   wiql: "SELECT [System.Id], [System.Title] FROM WorkItems WHERE [System.AssignedTo] = @Me AND [System.State] NOT IN ('Closed', 'Resolved', 'Done', 'Removed') ORDER BY [System.ChangedDate] DESC"
`;

export async function scaffoldLocalRepo(
  localDir: string,
  projectName: string,
  onProgress: (line: string) => void
): Promise<void> {
  if (fs.existsSync(localDir)) {
    throw new Error(`-local repo already exists at ${localDir}`);
  }

  onProgress(`Creating ${localDir}…`);
  fs.mkdirSync(path.join(localDir, 'local', 'bin'), { recursive: true });

  const bootstrapPath = path.join(localDir, 'local', 'bin', 'bootstrap');
  fs.writeFileSync(bootstrapPath, BOOTSTRAP_SCRIPT);
  fs.chmodSync(bootstrapPath, 0o755);

  fs.writeFileSync(path.join(localDir, '.stow-local-ignore'), STOW_IGNORE);
  fs.writeFileSync(path.join(localDir, 'wt.yaml'), WT_CONFIG);

  await execa('git', ['-C', localDir, 'init', '--quiet']);
  await execa('git', ['-C', localDir, 'add', '.']);
  await execa('git', ['-C', localDir, 'commit', '--quiet', '-m', `init: scaffold ${projectName}-local`]);

  onProgress(`Created ${projectName}-local at ${localDir}`);
}
