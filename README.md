# ContextPilot for VS Code

**Make every AI tool understand your codebase.**

ContextPilot generates and maintains AI context files (`.cursorrules`, `CLAUDE.md`, `copilot-instructions.md`) so AI coding tools actually understand your project.

![ContextPilot](images/icon.png)

## Features

### 🚀 Initialize Context
Generate context files for all AI tools with one click.

### 🔄 Sync Context
Keep context files updated as your codebase changes.

### 📝 Log Decisions
Record architectural decisions so AI understands your choices.

### 📊 Quality Score
Check how well your context files describe your project.

### 💾 Session Management
Save and resume your work sessions across editors.

## Requirements

You need the ContextPilot CLI installed:

```bash
# Quick install
curl -fsSL https://contextpilot.dev/install.sh | sh

# Or via Homebrew
brew tap contextpilot-dev/tap && brew install contextpilot
```

## Usage

### Command Palette

Press `Cmd+Shift+P` (Mac) or `Ctrl+Shift+P` (Windows/Linux) and type:

- `ContextPilot: Initialize Context Files` - Generate context files
- `ContextPilot: Sync Context Files` - Update after changes
- `ContextPilot: Log Decision` - Record a decision
- `ContextPilot: Check Context Score` - View quality score
- `ContextPilot: Save Session` - Save current work
- `ContextPilot: Resume Session` - Restore and copy context

### Sidebar

Click the ContextPilot icon in the activity bar to see:

- **Status** - Context file status
- **Decisions** - Logged architectural decisions
- **Session** - Current work session

### Status Bar

The status bar shows your context status:
- ✓ Context files configured
- ⚠ No context files (click to initialize)

## Extension Settings

| Setting | Description | Default |
|---------|-------------|---------|
| `contextpilot.cliPath` | Path to CLI binary | `contextpilot` |
| `contextpilot.autoSync` | Auto-sync on file save | `false` |
| `contextpilot.showStatusBar` | Show status bar item | `true` |

## Supported AI Tools

| Tool | Context File |
|------|--------------|
| Cursor | `.cursorrules` |
| Claude Code | `CLAUDE.md` |
| GitHub Copilot | `.github/copilot-instructions.md` |
| OpenClaw | `CLAUDE.md` |

## Links

- [Website](https://contextpilot.dev)
- [Documentation](https://contextpilot.dev/docs)
- [CLI Repository](https://github.com/contextpilot-dev/contextpilot)
- [Report Issues](https://github.com/contextpilot-dev/contextpilot-vscode/issues)

## License

MIT
