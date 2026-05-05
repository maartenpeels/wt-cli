# wt

A terminal UI for managing git worktrees. Open it and get a persistent dashboard showing all your worktrees at a glance — or use subcommands to script individual actions.

![wt TUI dashboard](img/cli.png)

## What it does

Git worktrees let you check out multiple branches at the same time in separate directories. `wt` makes them easy to manage: create new ones, jump into dev sessions, and clean up when you're done — without leaving the terminal.

## Usage

### TUI dashboard (no arguments)

```
wt
```

Opens a full-screen dashboard with two panels:

- **Left** — list of all worktrees with status badges (clean / dirty / untracked)
- **Right** — details for the selected worktree: git status, branch name, path, and whether a tmux/cmux session is already running

Key bindings:

| Key | Action |
|-----|--------|
| `↑` / `↓` | Navigate the list |
| `a` | Add a new worktree |
| `p` | Check out a PR branch (fetches first, then adds) |
| `d` | Delete the selected worktree |
| `o` | Open a dev session for the selected worktree |
| `s` | Set up a `-local` config repo (shown when one doesn't exist yet) |
| `q` | Quit |
| `Esc` | Cancel / close modal |

### Subcommands

```
wt status              # Show all worktrees with branch, path, and status
wt ls                  # Pick a worktree interactively; prints its path to stdout
wt add <branch>        # Create a worktree and run bootstrap
wt pr <branch>         # Fetch a branch from remote, then create a worktree
wt rm [branch]         # Remove a worktree (prompts if branch not given)
wt dev [name]          # Open a dev session (prompts if name not given)
wt setup               # Bootstrap a -local config repo
```

### `wt ls` + shell integration

`wt ls` prints the selected worktree path to stdout, making it easy to `cd` into one:

```bash
cd "$(wt ls)"
```

## Dev sessions

When opening a worktree (`o` in TUI, or `wt dev`), you'll be asked where to open it:

- `c` — cmux (requires the cmux app)
- `t` — tmux
- `N` — skip

A dev session opens a multi-window layout with `nvim`, `lazygit`, a shell, and an AI pane.

## First-time setup for a new project

Say you're cloning a project for the first time and want to work with worktrees from the start:

```bash
# 1. Clone the repo as the "main" checkout
git clone git@github.com:you/myapp.git ~/projects/myapp
cd ~/projects/myapp

# 2. Create the -local companion repo (holds your per-machine config)
wt setup
#    → creates ~/projects/myapp-local with a stub bootstrap script

# 3. Edit the bootstrap script for your project
#    (install deps, run mise, link env files, whatever the project needs)
nvim ~/projects/myapp-local/local/bin/bootstrap

# 4. Create your first feature worktree — bootstrap runs automatically
wt add feature/my-thing
#    → creates ~/projects/myapp-feature (next to the main checkout)
#    → runs bootstrap with that path
#    → asks if you want to open a tmux or cmux session
```

From here, `wt` (no args) shows you the dashboard for that workspace.

## The `-local` repo

`wt` supports a companion `-local` repo pattern. If your project is at `~/projects/myapp`, `wt` looks for a `-local` repo at `~/projects/myapp-local` that lives alongside it.

The `-local` repo holds per-machine config that shouldn't be committed to the main project: env files, editor settings, secrets, machine-specific tool config. It's a separate git repo you own and don't push anywhere.

The key file is `local/bin/bootstrap`. Whenever `wt add` or `wt pr` creates a new worktree, it runs that script with the new worktree path as its argument. The generated stub uses [stow](https://www.gnu.org/software/stow/) to symlink files from the `-local` repo into the worktree — add your own steps below that.

`wt setup` scaffolds the `-local` repo — it creates the directory structure, writes a bootstrap stub, and makes an initial commit. After setup, edit the bootstrap script for your project and push the repo somewhere private if you want to reuse it across machines.

## Roadmap

- [ ] Use git description in combination with jira cli to set it to the ticket description (git-hooks)
- [ ] Show Claude summaries on tui (press number to go to specific agent in cmux)
- [ ] **Customizable dev sessions** — configure the tabs opened in a session and the commands run inside them, per project or globally
- [ ] **Stale worktree detection** — flag worktrees whose branch has been merged or deleted on the remote, with a quick cleanup option
- [ ] **Remote branch picker** — interactive list of remote branches for `wt pr` instead of typing the name

## Installation

```bash
npm install
ln -sf "$PWD/bin/wt" ~/.local/bin/wt
```

Make sure `~/.local/bin` is on your `PATH`.

## Requirements

| Tool | Required | Purpose |
|------|----------|---------|
| [Node.js](https://nodejs.org/) 18+ | Yes | Runs `wt` |
| [git](https://git-scm.com/) | Yes | Worktree management |
| [stow](https://www.gnu.org/software/stow/) | For `-local` repo | Symlinks config files into each worktree |
| [tmux](https://github.com/tmux/tmux) | For dev sessions | Opens multi-window terminal sessions |
| [nvim](https://neovim.io/) | For dev sessions | Opened in the `nvim` pane |
| [lazygit](https://github.com/jesseduffield/lazygit) | For dev sessions | Opened in the `git` pane |
| [cmux](https://github.com/nickvdyck/cmux) | Optional | Alternative to tmux for dev sessions (macOS) |
