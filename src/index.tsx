import React from 'react';
import { render } from 'ink';
import meow from 'meow';
import App from './ui/App.js';
import { runCommand } from './commands/index.js';

const cli = meow(`
  Usage
    $ wt [command] [args]

  Commands
    add <branch>   Create a worktree and run bootstrap
    rm [branch]    Remove a worktree
    ls             Pick a worktree; prints path to stdout
    dev [name]     Open a worktree in a dev session
    pr <branch>    Fetch branch and create worktree
    status         Show all worktrees with status
    setup          Bootstrap a -local config repo

  No command: opens the TUI dashboard
`, { importMeta: import.meta });

if (cli.input.length > 0) {
  runCommand(cli.input[0]!, cli.input.slice(1)).catch((e) => {
    process.stderr.write(`Error: ${e.message}\n`);
    process.exit(1);
  });
} else {
  render(<App />);
}
