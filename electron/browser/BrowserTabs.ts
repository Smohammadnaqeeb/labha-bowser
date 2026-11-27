import { randomUUID } from "node:crypto";
import {
  WebContentsView,
  type BrowserWindow,
  type Event as ElectronEvent,
  type Input,
} from "electron";
import type { BrowserBounds, BrowserState, BrowserTab } from "../shared";
import {
  createNavigationErrorPage,
  isWebUrl,
  resolveNavigationInput,
} from "../navigation";
import type { BrowserDatabase } from "../storage/BrowserDatabase";

interface ManagedTab {
  state: BrowserTab;
  view: WebContentsView;
  showingLoadErrorFor?: string;
}

export class BrowserTabs {
  private readonly tabs = new Map<string, ManagedTab>();
  private activeTabId = "";
  private contentBounds: BrowserBounds = { x: 0, y: 112, width: 0, height: 0 };

  constructor(
    private readonly window: BrowserWindow,
    private readonly onChange: (state: BrowserState) => void,
    private readonly database?: BrowserDatabase,
  ) {
    this.window.webContents.on("before-input-event", (event, input) => {
      this.handleShortcutInput(event, input);
    });
  }

  getState(): BrowserState {
    return {
      tabs: [...this.tabs.values()].map(({ state }) => ({ ...state })),
      activeTabId: this.activeTabId,
    };
  }

  createTab(input = "https://www.google.com"): void {
    const id = randomUUID();
    const view = new WebContentsView({
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
      },
    });
    const tab: ManagedTab = {
      state: {
        id,
        title: "New tab",
        url: "",
        isLoading: false,
        canGoBack: false,
        canGoForward: false,
      },
      view,
    };

    this.tabs.set(id, tab);
    this.bindEvents(tab);
    this.activateTab(id);
    void this.navigate(id, input);
  }

  activateTab(id: string): void {
    const tab = this.tabs.get(id);
    if (!tab || this.activeTabId === id) return;

    const previous = this.tabs.get(this.activeTabId);
    if (previous) this.window.contentView.removeChildView(previous.view);
    this.activeTabId = id;
    this.window.contentView.addChildView(tab.view);
    tab.view.setBounds(this.contentBounds);
    this.emitChange();
  }

  closeTab(id: string): void {
    const tab = this.tabs.get(id);
    if (!tab) return;

    const wasActive = this.activeTabId === id;
    if (wasActive) this.window.contentView.removeChildView(tab.view);
    this.tabs.delete(id);
    tab.view.webContents.close();

    if (this.tabs.size === 0) {
      this.createTab();
      return;
    }

    if (wasActive) {
      const next = [...this.tabs.keys()][0];
      this.activeTabId = "";
      this.activateTab(next);
    } else {
      this.emitChange();
    }
  }

  async navigate(id: string, input: string): Promise<void> {
    const tab = this.tabs.get(id);
    if (!tab) return;
    const url = resolveNavigationInput(input);
    tab.showingLoadErrorFor = undefined;
    tab.state.url = url;
    tab.state.title = "Loading";
    tab.state.isLoading = true;
    tab.state.errorMessage = undefined;
    this.emitChange();
    try {
      await tab.view.webContents.loadURL(url);
      this.syncTab(tab);
    } catch (reason) {
      const code = (reason as { code?: string; errno?: number } | null)?.code;
      const message = reason instanceof Error ? reason.message : String(reason);
      if (code === "ERR_ABORTED" || message.includes("ERR_ABORTED")) {
        tab.state.isLoading = false;
        this.syncTab(tab);
        return;
      }
      this.showLoadError(tab, url, message);
    }
  }

  goBack(id: string): void {
    const tab = this.tabs.get(id);
    if (tab?.view.webContents.navigationHistory.canGoBack()) {
      tab.view.webContents.navigationHistory.goBack();
    }
  }

  goForward(id: string): void {
    const tab = this.tabs.get(id);
    if (tab?.view.webContents.navigationHistory.canGoForward()) {
      tab.view.webContents.navigationHistory.goForward();
    }
  }

  reload(id: string): void {
    const tab = this.tabs.get(id);
    if (!tab) return;
    if (tab.state.errorMessage) {
      void this.navigate(id, tab.state.url);
      return;
    }
    tab.view.webContents.reload();
  }

  stop(id: string): void {
    const tab = this.tabs.get(id);
    if (!tab || tab.view.webContents.isDestroyed()) return;
    tab.view.webContents.stop();
    tab.state.isLoading = false;
    this.syncTab(tab);
  }

  nextTab(reverse = false): void {
    const ids = [...this.tabs.keys()];
    if (ids.length <= 1) return;
    const currentIndex = ids.indexOf(this.activeTabId);
    const offset = reverse ? -1 : 1;
    const nextIndex = (currentIndex + offset + ids.length) % ids.length;
    this.activateTab(ids[nextIndex]);
  }

  setContentBounds(bounds: BrowserBounds): void {
    if (![bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite)) {
      return;
    }
    this.contentBounds = {
      x: Math.round(bounds.x),
      y: Math.round(bounds.y),
      width: Math.max(0, Math.round(bounds.width)),
      height: Math.max(0, Math.round(bounds.height)),
    };
    this.tabs.get(this.activeTabId)?.view.setBounds(this.contentBounds);
  }

  destroy(): void {
    for (const { view } of this.tabs.values()) {
      view.webContents.close();
    }
    this.tabs.clear();
  }

  private bindEvents(tab: ManagedTab): void {
    const { webContents } = tab.view;
    webContents.on("did-start-loading", () => {
      tab.state.isLoading = true;
      this.emitChange();
    });
    webContents.on("did-stop-loading", () => {
      tab.state.isLoading = false;
      this.syncTab(tab);
    });
    webContents.on("did-navigate", (_event, url) => {
      if (isWebUrl(url)) {
        tab.state.url = url;
        this.database?.recordVisit(url, webContents.getTitle() || tab.state.title);
      }
      this.syncTab(tab);
    });
    webContents.on("did-navigate-in-page", (_event, url) => {
      if (isWebUrl(url)) {
        tab.state.url = url;
        this.database?.recordVisit(url, webContents.getTitle() || tab.state.title);
      }
      this.syncTab(tab);
    });
    webContents.on("did-start-navigation", (_event, url, _isInPlace, isMainFrame) => {
      if (isMainFrame && isWebUrl(url)) {
        tab.showingLoadErrorFor = undefined;
        tab.state.url = url;
        tab.state.errorMessage = undefined;
      }
    });
    webContents.on(
      "did-fail-load",
      (_event, errorCode, errorDescription, failedUrl, isMainFrame) => {
        if (isMainFrame && errorCode !== -3 && isWebUrl(failedUrl)) {
          this.showLoadError(tab, failedUrl, errorDescription);
        }
      },
    );
    webContents.on("page-title-updated", (_event, title) => {
      tab.state.title = title || "New tab";
      if (isWebUrl(tab.state.url)) {
        this.database?.updateRecentVisitTitle(tab.state.url, tab.state.title);
      }
      this.emitChange();
    });
    webContents.on("will-navigate", (event, url) => {
      if (!isWebUrl(url)) event.preventDefault();
    });
    webContents.on("will-redirect", (event, url) => {
      if (!isWebUrl(url)) event.preventDefault();
    });
    webContents.setWindowOpenHandler(({ url }) => {
      if (isWebUrl(url)) this.createTab(url);
      return { action: "deny" };
    });
    webContents.on("before-input-event", (event, input) => {
      this.handleShortcutInput(event, input);
    });
  }

  private handleShortcutInput(event: ElectronEvent, input: Input): void {
    if (input.type !== "keyDown") return;

    const hasCtrlOrMeta = input.control || input.meta;
    const key = input.key.toLowerCase();

    if (hasCtrlOrMeta && !input.alt) {
      if (key === "t" && !input.shift) {
        event.preventDefault();
        this.createTab();
        return;
      }
      if (key === "w" && !input.shift && this.activeTabId) {
        event.preventDefault();
        this.closeTab(this.activeTabId);
        return;
      }
      if (input.key === "Tab") {
        event.preventDefault();
        this.nextTab(input.shift);
        return;
      }
      if (key === "l" && !input.shift) {
        event.preventDefault();
        if (!this.window.isDestroyed()) {
          this.window.webContents.focus();
          this.window.webContents.send("browser:focus-address");
        }
        return;
      }
      if (key === "r" && !input.shift && this.activeTabId) {
        event.preventDefault();
        this.reload(this.activeTabId);
        return;
      }
    }

    if (input.alt && !hasCtrlOrMeta && !input.shift && this.activeTabId) {
      if (input.key === "ArrowLeft") {
        event.preventDefault();
        this.goBack(this.activeTabId);
        return;
      }
      if (input.key === "ArrowRight") {
        event.preventDefault();
        this.goForward(this.activeTabId);
        return;
      }
    }

    if (input.key === "Escape" && !hasCtrlOrMeta && !input.alt && !input.shift) {
      const active = this.tabs.get(this.activeTabId);
      if (active?.state.isLoading) {
        event.preventDefault();
        this.stop(this.activeTabId);
      }
    }
  }

  private syncTab(tab: ManagedTab): void {
    const history = tab.view.webContents.navigationHistory;
    tab.state.canGoBack = history.canGoBack();
    tab.state.canGoForward = history.canGoForward();
    this.emitChange();
  }

  private showLoadError(tab: ManagedTab, url: string, reason: string): void {
    if (tab.showingLoadErrorFor === url || tab.view.webContents.isDestroyed()) return;

    tab.showingLoadErrorFor = url;
    tab.state.url = url;
    tab.state.title = "Page unavailable";
    tab.state.isLoading = false;
    tab.state.errorMessage = reason;
    this.syncTab(tab);
    void tab.view.webContents
      .loadURL(createNavigationErrorPage(url, reason))
      .catch((error: unknown) => {
        console.error("Failed to display the navigation error page", error);
      });
  }

  private emitChange(): void {
    if (!this.window.isDestroyed()) this.onChange(this.getState());
  }
}
