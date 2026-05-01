import React from 'react';
import { render } from 'ink';

export async function runCommand(command: string, args: string[]): Promise<void> {
  switch (command) {
    case 'status':
    case 'st': {
      const { default: StatusCommand } = await import('./status.js');
      const { waitUntilExit } = render(React.createElement(StatusCommand));
      await waitUntilExit();
      return;
    }
    case 'ls':
    case 'go':
    case 'cd': {
      const { default: LsCommand } = await import('./ls.js');
      let result: string | null = null;
      const { waitUntilExit } = render(
        React.createElement(LsCommand, { onSelect: (p: string) => { result = p; } })
      );
      await waitUntilExit();
      if (result) process.stdout.write(result + '\n');
      return;
    }
    case 'setup': {
      const { default: SetupCommand } = await import('./setup.js');
      const { waitUntilExit } = render(React.createElement(SetupCommand));
      await waitUntilExit();
      return;
    }
    case 'add': {
      if (!args[0]) { process.stderr.write('Usage: wt add <branch>\n'); process.exit(1); }
      const { default: AddCommand } = await import('./add.js');
      const { waitUntilExit } = render(React.createElement(AddCommand, { branch: args[0] }));
      await waitUntilExit();
      return;
    }
    case 'pr': {
      if (!args[0]) { process.stderr.write('Usage: wt pr <branch>\n'); process.exit(1); }
      const { default: PrCommand } = await import('./pr.js');
      const { waitUntilExit } = render(React.createElement(PrCommand, { branch: args[0] }));
      await waitUntilExit();
      return;
    }
    case 'rm':
    case 'cleanup': {
      const { default: RmCommand } = await import('./rm.js');
      const { waitUntilExit } = render(React.createElement(RmCommand, { branch: args[0] }));
      await waitUntilExit();
      return;
    }
    case 'dev': {
      const { default: DevCommand } = await import('./dev.js');
      const { waitUntilExit } = render(React.createElement(DevCommand, { name: args[0] }));
      await waitUntilExit();
      return;
    }
    default:
      process.stderr.write(`Unknown command: ${command}\nRun 'wt' with no args to open the TUI.\n`);
      process.exit(1);
  }
}
