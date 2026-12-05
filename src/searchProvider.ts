import * as vscode from "vscode";
import type { CodeOwnerService } from "./codeOwnerService";
import type { GitIgnoreService } from "./gitIgnoreService";
import { rewritePatternsForWorkspaceFolders } from "./workspaceSupport";
import type { ProfileEnrichmentService } from "./profile/profileEnrichmentService";
import { parseProfileOverrides } from "./profile/profileOverrides";
import type { OwnerDisplayInfo, PublicProfile } from "./profile/types";

export class CodeOwnerSearchProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = "codeOwner.searchView";

  private _view?: vscode.WebviewView;
  private _profiles: ReadonlyMap<string, PublicProfile> = new Map();
  private _profileGeneration = 0;

  constructor(
    private readonly _extensionUri: vscode.Uri,
    private readonly _codeOwnerService: CodeOwnerService,
    private readonly _gitIgnoreService: GitIgnoreService,
    private readonly _profileEnrichmentService: ProfileEnrichmentService,
  ) {}

  public resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken,
  ) {
    this._view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this._extensionUri],
    };

    webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

    webviewView.webview.onDidReceiveMessage(async (data) => {
      switch (data.type) {
        case "getActiveFileInfo":
          this._sendActiveFileInfo();
          break;
        case "getCodeOwners":
          this._sendCodeOwners();
          break;
        case "searchByCodeOwner":
          this._searchByCodeOwner(data.owner, data.hideGitIgnoreFiles);
          break;
        case "reloadCodeOwners":
          this._reloadCodeOwners();
          break;
      }
    });

    // Send initial data if services are already initialized
    if (this._codeOwnerService.hasCodeOwnersFile()) {
      // Small delay to ensure webview is ready
      setTimeout(() => {
        this._sendCodeOwners();
        this._sendActiveFileInfo();
      }, 100);
    }
  }

  private _getActiveFileCodeOwner(): {
    display: string;
    owners: OwnerDisplayInfo[];
    isUnowned: boolean;
  } | null {
    const activeEditor = vscode.window.activeTextEditor;
    if (!activeEditor) {
      return null;
    }

    if (!this._codeOwnerService.hasCodeOwnersFile()) {
      return null;
    }

    const filePath = activeEditor.document.fileName;
    const codeOwnerInfo = this._codeOwnerService.getCodeOwnerForFile(filePath);

    if (codeOwnerInfo.isUnowned || codeOwnerInfo.owners.length === 0) {
      return {
        display: "Unowned",
        owners: [],
        isUnowned: true,
      };
    }

    // Return all owners - display logic will be handled in the UI
    return {
      display: "", // Not used anymore - UI will create badges
      owners: codeOwnerInfo.owners.map((owner) =>
        this._getOwnerDisplayInfo(owner),
      ),
      isUnowned: false,
    };
  }

  private _sendActiveFileInfo(): void {
    const codeOwnerInfo = this._getActiveFileCodeOwner();
    const activeEditor = vscode.window.activeTextEditor;

    let fileName = null;
    if (activeEditor) {
      fileName = activeEditor.document.fileName.split("/").pop();
    }

    if (this._view) {
      this._view.webview.postMessage({
        type: "activeFileInfo",
        codeOwner: codeOwnerInfo,
        fileName: fileName,
        hasCodeOwnersFile: this._codeOwnerService.hasCodeOwnersFile(),
      });
    }
  }

  public refresh(): void {
    void this._reloadCodeOwners();
  }

  public updateActiveFileInfo(): void {
    // Only send if webview is available
    if (this._view) {
      this._sendActiveFileInfo();
    }
  }

  public initializeData(): void {
    if (this._view) {
      this._sendCodeOwners();
      this._sendActiveFileInfo();
    }
    void this._updateProfileEnrichment();
  }

  public updateProfileEnrichment(): void {
    void this._updateProfileEnrichment();
  }

  private _sendCodeOwners(): void {
    if (this._view) {
      const allOwners = this._codeOwnerService
        .getAllOwners()
        .map((owner) => this._getOwnerDisplayInfo(owner));
      const hasCodeOwnersFile = this._codeOwnerService.hasCodeOwnersFile();

      this._view.webview.postMessage({
        type: "codeOwners",
        owners: allOwners,
        hasCodeOwnersFile: hasCodeOwnersFile,
        codeOwnersPath: this._codeOwnerService.getCodeOwnersFilePath(),
      });
    }
  }

  private async _reloadCodeOwners(): Promise<void> {
    try {
      const [codeOwnerSuccess, gitIgnoreSuccess] = await Promise.all([
        this._codeOwnerService.initialize(),
        this._gitIgnoreService.initialize(),
      ]);

      if (codeOwnerSuccess) {
        await this._updateProfileEnrichment();
        // Send updated code owners to webview
        this._sendCodeOwners();
        // Update active file info with new ownership data
        this._sendActiveFileInfo();

        const gitIgnoreStatus = gitIgnoreSuccess ? " and .gitignore" : "";
        vscode.window.showInformationMessage(
          `CODEOWNERS${gitIgnoreStatus} file(s) reloaded successfully`,
        );
      } else {
        vscode.window.showWarningMessage(
          "No CODEOWNERS file found in workspace",
        );
      }
    } catch (error) {
      console.error("Error reloading files:", error);
      vscode.window.showErrorMessage("Failed to reload CODEOWNERS file");
    }
  }

  private _getOwnerDisplayInfo(owner: string): OwnerDisplayInfo {
    const profile = this._profiles.get(owner);
    return {
      owner,
      ...(profile
        ? {
            username: profile.username,
            ...(profile.name ? { displayName: profile.name } : {}),
          }
        : {}),
    };
  }

  private async _updateProfileEnrichment(): Promise<void> {
    const generation = ++this._profileGeneration;
    const codeOwnersFilePath = this._codeOwnerService.getCodeOwnersFilePath();
    const resource = codeOwnersFilePath
      ? vscode.Uri.file(codeOwnersFilePath)
      : undefined;
    const enabled = vscode.workspace
      .getConfiguration("searchByCodeOwner", resource)
      .get<boolean>("fetchGitHubUserInfo", false);
    const overrides = parseProfileOverrides(
      vscode.workspace
        .getConfiguration("codeOwner", resource)
        .get<Record<string, unknown>>("profileOverrides"),
    );

    if ((!enabled && overrides.length === 0) || !codeOwnersFilePath) {
      this._profiles = new Map();
      this._sendCodeOwners();
      this._sendActiveFileInfo();
      return;
    }

    try {
      await this._profileEnrichmentService.enrich(
        this._codeOwnerService.getAllOwners(),
        codeOwnersFilePath,
        (profiles) => {
          if (generation !== this._profileGeneration) {
            return;
          }
          this._profiles = profiles;
          this._sendCodeOwners();
          this._sendActiveFileInfo();
        },
        () => generation === this._profileGeneration,
        { fetchRemoteProfiles: enabled, overrides },
      );
    } catch {
      // Profile enrichment is optional and must never interrupt CODEOWNERS use.
    }
  }

  private async _searchByCodeOwner(
    owner: string,
    hideGitIgnoreFiles = true,
  ): Promise<void> {
    if (!this._codeOwnerService.hasCodeOwnersFile()) {
      vscode.window.showWarningMessage("No CODEOWNERS file found in workspace");
      return;
    }

    try {
      // First, open the native search sidebar to ensure it's available
      await vscode.commands.executeCommand("workbench.view.search");

      const ownership = this._codeOwnerService.getFilePatternsForOwner(owner);

      // Generate include and exclude patterns for the selected owner
      const includePatterns = rewritePatternsForWorkspaceFolders(
        this._codeOwnerService.generateIncludePatterns(
          ownership.includePatterns,
        ),
      );
      const excludePatterns = rewritePatternsForWorkspaceFolders(
        this._codeOwnerService.generateExcludePatterns(
          ownership.excludePatterns,
        ),
      );

      // Add gitignore exclusions if enabled
      if (hideGitIgnoreFiles && this._gitIgnoreService.hasGitIgnoreFile()) {
        const gitIgnorePatterns = rewritePatternsForWorkspaceFolders(
          this._gitIgnoreService.getIgnorePatterns(),
        );
        excludePatterns.push(...gitIgnorePatterns);
      }

      if (includePatterns.length === 0) {
        vscode.window.showInformationMessage(
          `No files found for code owner: ${owner}`,
        );
        return;
      }

      // Omit query so VS Code preserves the user's existing search prompt.
      const includeString = includePatterns.join(",");
      const excludeString = excludePatterns.join(",");

      await vscode.commands.executeCommand("workbench.action.findInFiles", {
        filesToInclude: includeString,
        filesToExclude: excludeString,
      });

      vscode.window.showInformationMessage(`Applied "${owner}" file filters`);
    } catch (error) {
      console.error("Error applying code owner filters:", error);
      vscode.window.showErrorMessage(
        `Failed to apply code owner filters: ${error}`,
      );
    }
  }

  private _getHtmlForWebview(webview: vscode.Webview): string {
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._extensionUri, "media", "main.js"),
    );
    const styleResetUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._extensionUri, "media", "reset.css"),
    );
    const styleVSCodeUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this._extensionUri, "media", "vscode.css"),
    );
    const nonce = this._getNonce();

    return `<!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; font-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
                <style>
                  body {
                    visibility: hidden;
                  }
                </style>
                <link href="${styleResetUri}" rel="stylesheet">
                <link href="${styleVSCodeUri}" rel="stylesheet">
                <title>Search by Code Owner</title>
            </head>
            <body>
                <main class="search-container">
                    <div class="active-file-info">
                        <div id="activeFileDisplay" class="file-display" role="region" aria-labelledby="activeFileLabel">
                            <div id="activeFileLabel" class="file-label">Active File Owner(s)</div>
                            <div id="fileCodeOwner" class="code-owner-badges"></div>
                        </div>
                    </div>
                    
                    <div class="search-inputs">
                        <div class="main-action">
                            <h1>Code Owner File Filters</h1>
                            <p>Apply include/exclude patterns to VSCode's native search based on code ownership:</p>
                            
                            <div class="code-owner-selector">
                                <label for="codeOwnerInput">Select or Type Code Owner:</label>
                                <div class="searchable-dropdown">
                                    <input
                                        type="text"
                                        id="codeOwnerInput"
                                        class="code-owner-input"
                                        placeholder="Select or type code owner…"
                                        autocomplete="off"
                                        role="combobox"
                                        aria-autocomplete="list"
                                        aria-expanded="false"
                                        aria-controls="codeOwnerDropdown"
                                    >
                                    <button
                                        type="button"
                                        id="dropdownToggle"
                                        class="dropdown-toggle"
                                        title="Show all code owners"
                                        aria-label="Show all code owners"
                                        aria-expanded="false"
                                        aria-controls="codeOwnerDropdown"
                                    ><span aria-hidden="true">▼</span></button>
                                    <div id="codeOwnerDropdown" class="code-owner-dropdown hidden" role="listbox" aria-label="Code owners">
                                        <div class="dropdown-item loading">Loading…</div>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="filter-options">
                                <label class="toggle-container">
                                    <input type="checkbox" id="hideGitIgnore" checked>
                                    <span class="toggle-slider" aria-hidden="true"></span>
                                    <span class="toggle-label">Hide <code>.gitignore</code> ignored patterns</span>
                                </label>
                            </div>
                            
                            <button type="button" id="searchByOwnerBtn" class="search-button" title="Apply code owner filters to native search (preserves your search query)">
                                Apply Owner Filters
                            </button>
                        </div>
                    </div>
                    
                    <div class="reload-section">
                        <button type="button" id="reloadCodeOwners" class="reload-button" title="Reload CODEOWNERS file">
                            Refresh CODEOWNERS
                        </button>
                    </div>

                    <div id="statusLiveRegion" class="sr-only" aria-live="polite"></div>
                </main>
                
                <script nonce="${nonce}" src="${scriptUri}"></script>
            </body>
            </html>`;
  }

  private _getNonce(): string {
    let text = "";
    const possible =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789" as const;
    for (let i = 0; i < 32; i++) {
      text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
  }
}
