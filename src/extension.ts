import * as vscode from 'vscode';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import * as fs from 'fs';

const execAsync = promisify(exec);

let statusBarItem: vscode.StatusBarItem;
let outputChannel: vscode.OutputChannel;

export function activate(context: vscode.ExtensionContext) {
    console.log('ContextPilot extension activated');
    
    // Create output channel
    outputChannel = vscode.window.createOutputChannel('ContextPilot');
    
    // Create status bar item
    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBarItem.command = 'contextpilot.openDashboard';
    context.subscriptions.push(statusBarItem);
    
    // Register commands
    context.subscriptions.push(
        vscode.commands.registerCommand('contextpilot.init', cmdInit),
        vscode.commands.registerCommand('contextpilot.sync', cmdSync),
        vscode.commands.registerCommand('contextpilot.decision', cmdDecision),
        vscode.commands.registerCommand('contextpilot.score', cmdScore),
        vscode.commands.registerCommand('contextpilot.save', cmdSave),
        vscode.commands.registerCommand('contextpilot.resume', cmdResume),
        vscode.commands.registerCommand('contextpilot.openDashboard', cmdOpenDashboard),
    );
    
    // Register tree data providers
    const statusProvider = new StatusTreeProvider();
    const decisionsProvider = new DecisionsTreeProvider();
    const sessionProvider = new SessionTreeProvider();
    
    vscode.window.registerTreeDataProvider('contextpilot.status', statusProvider);
    vscode.window.registerTreeDataProvider('contextpilot.decisions', decisionsProvider);
    vscode.window.registerTreeDataProvider('contextpilot.session', sessionProvider);
    
    // Update status bar
    updateStatusBar();
    
    // Auto-sync on save (if enabled)
    const config = vscode.workspace.getConfiguration('contextpilot');
    if (config.get('autoSync')) {
        vscode.workspace.onDidSaveTextDocument(() => {
            cmdSync();
        });
    }
}

export function deactivate() {
    if (statusBarItem) {
        statusBarItem.dispose();
    }
}

// Helper: Get CLI path
function getCliPath(): string {
    const config = vscode.workspace.getConfiguration('contextpilot');
    return config.get('cliPath', 'contextpilot');
}

// Helper: Get workspace folder
function getWorkspaceFolder(): string | undefined {
    const folders = vscode.workspace.workspaceFolders;
    return folders?.[0]?.uri.fsPath;
}

// Helper: Run CLI command
async function runCli(args: string[]): Promise<{ stdout: string; stderr: string }> {
    const cliPath = getCliPath();
    const cwd = getWorkspaceFolder();
    
    if (!cwd) {
        throw new Error('No workspace folder open');
    }
    
    const command = `${cliPath} ${args.join(' ')}`;
    outputChannel.appendLine(`> ${command}`);
    
    try {
        const result = await execAsync(command, { cwd });
        outputChannel.appendLine(result.stdout);
        if (result.stderr) {
            outputChannel.appendLine(result.stderr);
        }
        return result;
    } catch (error: any) {
        outputChannel.appendLine(`Error: ${error.message}`);
        throw error;
    }
}

// Helper: Update status bar
async function updateStatusBar() {
    const config = vscode.workspace.getConfiguration('contextpilot');
    if (!config.get('showStatusBar')) {
        statusBarItem.hide();
        return;
    }
    
    const cwd = getWorkspaceFolder();
    if (!cwd) {
        statusBarItem.hide();
        return;
    }
    
    // Check if context files exist
    const hasContext = fs.existsSync(path.join(cwd, '.cursorrules')) ||
                       fs.existsSync(path.join(cwd, 'CLAUDE.md'));
    
    if (hasContext) {
        statusBarItem.text = '$(check) ContextPilot';
        statusBarItem.tooltip = 'Context files configured. Click to open dashboard.';
    } else {
        statusBarItem.text = '$(warning) ContextPilot';
        statusBarItem.tooltip = 'No context files. Click to initialize.';
    }
    
    statusBarItem.show();
}

// Command: Init
async function cmdInit() {
    const cwd = getWorkspaceFolder();
    if (!cwd) {
        vscode.window.showErrorMessage('No workspace folder open');
        return;
    }
    
    try {
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: 'ContextPilot: Initializing...',
            cancellable: false
        }, async () => {
            await runCli(['init']);
        });
        
        vscode.window.showInformationMessage('ContextPilot: Context files generated!');
        updateStatusBar();
        
        // Refresh tree views
        vscode.commands.executeCommand('contextpilot.status.refresh');
        
    } catch (error: any) {
        vscode.window.showErrorMessage(`ContextPilot init failed: ${error.message}`);
    }
}

// Command: Sync
async function cmdSync() {
    try {
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: 'ContextPilot: Syncing...',
            cancellable: false
        }, async () => {
            await runCli(['sync']);
        });
        
        vscode.window.showInformationMessage('ContextPilot: Context files synced!');
        
    } catch (error: any) {
        vscode.window.showErrorMessage(`ContextPilot sync failed: ${error.message}`);
    }
}

// Command: Decision
async function cmdDecision() {
    const decision = await vscode.window.showInputBox({
        prompt: 'Enter your architectural decision',
        placeHolder: 'e.g., Using Zustand for state management because...'
    });
    
    if (!decision) {
        return;
    }
    
    try {
        await runCli(['decision', `"${decision}"`]);
        vscode.window.showInformationMessage('ContextPilot: Decision logged!');
        
        // Refresh decisions view
        vscode.commands.executeCommand('contextpilot.decisions.refresh');
        
    } catch (error: any) {
        vscode.window.showErrorMessage(`ContextPilot decision failed: ${error.message}`);
    }
}

// Command: Score
async function cmdScore() {
    try {
        const { stdout } = await runCli(['score']);
        
        // Show in output channel
        outputChannel.show();
        
        // Extract score from output (simple parsing)
        const scoreMatch = stdout.match(/Score:\s*(\d+)/i);
        if (scoreMatch) {
            vscode.window.showInformationMessage(`ContextPilot: Context quality score: ${scoreMatch[1]}/100`);
        }
        
    } catch (error: any) {
        vscode.window.showErrorMessage(`ContextPilot score failed: ${error.message}`);
    }
}

// Command: Save Session
async function cmdSave() {
    const task = await vscode.window.showInputBox({
        prompt: 'What are you working on?',
        placeHolder: 'e.g., Implementing user authentication'
    });
    
    if (!task) {
        return;
    }
    
    const state = await vscode.window.showInputBox({
        prompt: 'Current state/progress (optional)',
        placeHolder: 'e.g., Login done, working on OAuth'
    });
    
    try {
        const args = ['save', `"${task}"`];
        if (state) {
            args.push('--state', `"${state}"`);
        }
        
        await runCli(args);
        vscode.window.showInformationMessage('ContextPilot: Session saved!');
        
        // Refresh session view
        vscode.commands.executeCommand('contextpilot.session.refresh');
        
    } catch (error: any) {
        vscode.window.showErrorMessage(`ContextPilot save failed: ${error.message}`);
    }
}

// Command: Resume Session
async function cmdResume() {
    try {
        const { stdout } = await runCli(['resume']);
        
        // Copy to clipboard
        await vscode.env.clipboard.writeText(stdout);
        vscode.window.showInformationMessage('ContextPilot: Session context copied to clipboard!');
        
    } catch (error: any) {
        vscode.window.showErrorMessage(`ContextPilot resume failed: ${error.message}`);
    }
}

// Command: Open Dashboard
function cmdOpenDashboard() {
    // Show quick pick with options
    vscode.window.showQuickPick([
        { label: '$(rocket) Initialize', description: 'Generate context files', command: 'contextpilot.init' },
        { label: '$(sync) Sync', description: 'Update context files', command: 'contextpilot.sync' },
        { label: '$(note) Log Decision', description: 'Record an architectural decision', command: 'contextpilot.decision' },
        { label: '$(graph) Check Score', description: 'View context quality score', command: 'contextpilot.score' },
        { label: '$(save) Save Session', description: 'Save current work session', command: 'contextpilot.save' },
        { label: '$(history) Resume Session', description: 'Restore and copy session context', command: 'contextpilot.resume' },
    ], {
        placeHolder: 'ContextPilot Actions'
    }).then(selection => {
        if (selection) {
            vscode.commands.executeCommand(selection.command);
        }
    });
}

// Tree Data Provider: Status
class StatusTreeProvider implements vscode.TreeDataProvider<StatusItem> {
    private _onDidChangeTreeData = new vscode.EventEmitter<StatusItem | undefined>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
    
    refresh(): void {
        this._onDidChangeTreeData.fire(undefined);
    }
    
    getTreeItem(element: StatusItem): vscode.TreeItem {
        return element;
    }
    
    async getChildren(): Promise<StatusItem[]> {
        const cwd = getWorkspaceFolder();
        if (!cwd) {
            return [new StatusItem('No workspace open', '', vscode.TreeItemCollapsibleState.None)];
        }
        
        const items: StatusItem[] = [];
        
        // Check for context files
        const files = ['.cursorrules', 'CLAUDE.md', '.github/copilot-instructions.md'];
        for (const file of files) {
            const filePath = path.join(cwd, file);
            const exists = fs.existsSync(filePath);
            const icon = exists ? '$(check)' : '$(x)';
            const status = exists ? 'Configured' : 'Missing';
            items.push(new StatusItem(`${icon} ${file}`, status, vscode.TreeItemCollapsibleState.None));
        }
        
        return items;
    }
}

class StatusItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly description: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState
    ) {
        super(label, collapsibleState);
        this.description = description;
    }
}

// Tree Data Provider: Decisions
class DecisionsTreeProvider implements vscode.TreeDataProvider<DecisionItem> {
    private _onDidChangeTreeData = new vscode.EventEmitter<DecisionItem | undefined>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
    
    refresh(): void {
        this._onDidChangeTreeData.fire(undefined);
    }
    
    getTreeItem(element: DecisionItem): vscode.TreeItem {
        return element;
    }
    
    async getChildren(): Promise<DecisionItem[]> {
        const cwd = getWorkspaceFolder();
        if (!cwd) {
            return [];
        }
        
        const decisionsPath = path.join(cwd, '.contextpilot', 'decisions.json');
        if (!fs.existsSync(decisionsPath)) {
            return [new DecisionItem('No decisions logged yet', '', vscode.TreeItemCollapsibleState.None)];
        }
        
        try {
            const data = JSON.parse(fs.readFileSync(decisionsPath, 'utf-8'));
            return (data.decisions || []).map((d: any) => 
                new DecisionItem(d.text, d.timestamp, vscode.TreeItemCollapsibleState.None)
            );
        } catch {
            return [new DecisionItem('Error loading decisions', '', vscode.TreeItemCollapsibleState.None)];
        }
    }
}

class DecisionItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly description: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState
    ) {
        super(label, collapsibleState);
        this.description = description;
        this.iconPath = new vscode.ThemeIcon('note');
    }
}

// Tree Data Provider: Session
class SessionTreeProvider implements vscode.TreeDataProvider<SessionItem> {
    private _onDidChangeTreeData = new vscode.EventEmitter<SessionItem | undefined>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
    
    refresh(): void {
        this._onDidChangeTreeData.fire(undefined);
    }
    
    getTreeItem(element: SessionItem): vscode.TreeItem {
        return element;
    }
    
    async getChildren(): Promise<SessionItem[]> {
        const cwd = getWorkspaceFolder();
        if (!cwd) {
            return [];
        }
        
        const sessionPath = path.join(cwd, '.contextpilot', 'session.json');
        if (!fs.existsSync(sessionPath)) {
            return [new SessionItem('No active session', '', vscode.TreeItemCollapsibleState.None)];
        }
        
        try {
            const data = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));
            return [
                new SessionItem(`Task: ${data.task || 'None'}`, '', vscode.TreeItemCollapsibleState.None),
                new SessionItem(`State: ${data.state || 'None'}`, '', vscode.TreeItemCollapsibleState.None),
                new SessionItem(`Saved: ${data.savedAt || 'Never'}`, '', vscode.TreeItemCollapsibleState.None),
            ];
        } catch {
            return [new SessionItem('Error loading session', '', vscode.TreeItemCollapsibleState.None)];
        }
    }
}

class SessionItem extends vscode.TreeItem {
    constructor(
        public readonly label: string,
        public readonly description: string,
        public readonly collapsibleState: vscode.TreeItemCollapsibleState
    ) {
        super(label, collapsibleState);
        this.description = description;
    }
}

// Register refresh commands
vscode.commands.registerCommand('contextpilot.status.refresh', () => {
    // This would need the provider instance - simplified for now
});
vscode.commands.registerCommand('contextpilot.decisions.refresh', () => {
    // This would need the provider instance - simplified for now
});
vscode.commands.registerCommand('contextpilot.session.refresh', () => {
    // This would need the provider instance - simplified for now
});
