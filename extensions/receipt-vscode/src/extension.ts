import * as vscode from 'vscode';
import type { HistoryEntry, Session } from 'receipt-core';

interface ReceiptCore {
  listHistory(cwd: string, opts?: { limit?: number; tag?: string; query?: string }): HistoryEntry[];
  findSession(cwd: string, id: string): Session | null;
  renderHtml(input: Session | unknown): string;
}

async function loadCore(): Promise<ReceiptCore> {
  return (await import('receipt-core')) as unknown as ReceiptCore;
}

class ReceiptPanel {
  public static current: ReceiptPanel | undefined;
  readonly panel: vscode.WebviewPanel;

  private constructor(panel: vscode.WebviewPanel) {
    this.panel = panel;
    panel.onDidDispose(() => { ReceiptPanel.current = undefined; });
  }

  public static async create(context: vscode.ExtensionContext): Promise<void> {
    const column = vscode.window.activeTextEditor ? vscode.ViewColumn.Beside : vscode.ViewColumn.One;
    const panel = vscode.window.createWebviewPanel('receipt', 'Receipt', column, {
      enableScripts: false,
      retainContextWhenHidden: true
    });
    ReceiptPanel.current = new ReceiptPanel(panel);
    await ReceiptPanel.current.render();
  }

  public async render(): Promise<void> {
    const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd();
    let html: string;
    try {
      const core = await loadCore();
      const history = core.listHistory(cwd, { limit: 1 });
      const latest = history[0];
      if (!latest) {
        html = renderEmpty('No sessions recorded yet. Run the receipt CLI (e.g. `receipt record`) first.');
      } else {
        const session = core.findSession(cwd, latest.id);
        html = session ? core.renderHtml(session) : renderEmpty('Session not found.');
      }
    } catch (err) {
      html = renderEmpty(`Failed to load receipt: ${err instanceof Error ? err.message : String(err)}`);
    }
    this.panel.webview.html = html;
  }
}

function renderEmpty(message: string): string {
  const safe = message.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:sans-serif;padding:2rem;color:#333"><h1>Receipt</h1><p>${safe}</p></body></html>`;
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('receipt.renderCurrentSession', async () => {
      if (ReceiptPanel.current) {
        ReceiptPanel.current.panel.reveal(vscode.ViewColumn.One);
        await ReceiptPanel.current.render();
        return;
      }
      await ReceiptPanel.create(context);
    })
  );
}

export function deactivate(): void {}
