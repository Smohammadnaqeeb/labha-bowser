import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Clock,
  Download,
  Folder,
  Globe2,
  LoaderCircle,
  LockKeyhole,
  Plus,
  RotateCw,
  Search,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import type {
  BookmarkFolder,
  BookmarkItem,
  DownloadRecord,
  HistoryClearPeriod,
  HistoryEntry,
} from "../electron/shared";
import { LibraryPanel, type PanelTab } from "./components/LibraryPanel";
import { useBrowserStore } from "./store/browserStore";

function displayAddress(url: string): string {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    return parsed.hostname + parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return url;
  }
}

export default function App() {
  const { tabs, activeTabId, setState } = useBrowserStore();
  const desktopAvailable = typeof window.labha !== "undefined";
  const activeTab = tabs.find((tab) => tab.id === activeTabId);
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [activePanel, setActivePanel] = useState<PanelTab | null>(null);
  const [folders, setFolders] = useState<BookmarkFolder[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [barBookmarks, setBarBookmarks] = useState<BookmarkItem[]>([]);
  const [barFolders, setBarFolders] = useState<BookmarkFolder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | "all" | "root">("all");
  const [bookmarkQuery, setBookmarkQuery] = useState("");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyQuery, setHistoryQuery] = useState("");
  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const contentRef = useRef<HTMLElement>(null);
  const addressRef = useRef<HTMLInputElement>(null);

  const refreshBookmarks = useCallback(async (query = bookmarkQuery) => {
    if (!desktopAvailable) return;
    const [filtered, all] = await Promise.all([
      window.labha.getBookmarks(query),
      query ? window.labha.getBookmarks("") : Promise.resolve(null),
    ]);
    setFolders(filtered.folders);
    setBookmarks(filtered.bookmarks);
    setBarFolders((all ?? filtered).folders);
    setBarBookmarks((all ?? filtered).bookmarks);
  }, [bookmarkQuery, desktopAvailable]);

  const refreshHistory = useCallback(async (query = historyQuery) => {
    if (!desktopAvailable) return;
    const entries = await window.labha.getHistory(query);
    setHistory(entries);
  }, [desktopAvailable, historyQuery]);

  useEffect(() => {
    if (!desktopAvailable) return;
    let mounted = true;
    const unsubscribeState = window.labha.onStateChange((state) => {
      if (mounted) setState(state);
    });
    const unsubscribeFocus = window.labha.onFocusAddress(() => {
      if (mounted) focusAddress();
    });
    const unsubscribeDownloads = window.labha.onDownloadsChange((records) => {
      if (!mounted) return;
      setDownloads((prev) => {
        const hadNew = records.length > prev.length && records.some((r) => r.status === "in_progress");
        if (hadNew) setActivePanel("downloads");
        return records;
      });
    });
    void window.labha.getState().then((state) => {
      if (mounted) setState(state);
    });
    void window.labha.getDownloads().then((records) => {
      if (mounted) setDownloads(records);
    });
    void refreshBookmarks("");
    return () => {
      mounted = false;
      unsubscribeState();
      unsubscribeFocus();
      unsubscribeDownloads();
    };
  }, [desktopAvailable, refreshBookmarks, setState]);

  useEffect(() => {
    if (!desktopAvailable) return;
    void refreshBookmarks(bookmarkQuery);
  }, [bookmarkQuery, desktopAvailable, refreshBookmarks]);

  useEffect(() => {
    if (!desktopAvailable || activePanel !== "history") return;
    void refreshHistory(historyQuery);
  }, [activePanel, activeTab?.url, activeTab?.title, desktopAvailable, historyQuery, refreshHistory]);

  useEffect(() => {
    setAddress(activeTab ? displayAddress(activeTab.url) : "");
    setError("");
  }, [activeTab?.id, activeTab?.url]);

  useEffect(() => {
    if (!desktopAvailable) return;
    const element = contentRef.current;
    if (!element) return;

    const updateBounds = () => {
      const rect = element.getBoundingClientRect();
      window.labha.setContentBounds({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      });
    };
    const observer = new ResizeObserver(updateBounds);
    observer.observe(element);
    window.addEventListener("resize", updateBounds);
    updateBounds();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateBounds);
    };
  }, [desktopAvailable]);

  async function submitAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!desktopAvailable) return;
    if (!activeTab || !address.trim()) return;
    setError("");
    try {
      await window.labha.navigate(activeTab.id, address);
      addressRef.current?.blur();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not open this address.");
      addressRef.current?.select();
    }
  }

  function focusAddress() {
    addressRef.current?.focus();
    addressRef.current?.select();
  }

  const activeBookmark = activeTab?.url
    ? barBookmarks.find((item) => item.url === activeTab.url)
    : undefined;

  async function toggleCurrentBookmark() {
    if (!desktopAvailable || !activeTab?.url) return;
    if (activeBookmark) {
      setSelectedFolderId("all");
      setActivePanel("bookmarks");
      return;
    }
    await window.labha.addBookmark({
      title: activeTab.title || activeTab.url,
      url: activeTab.url,
      folderId: null,
    });
    await refreshBookmarks();
  }

  function openUrlFromLibrary(url: string) {
    if (!desktopAvailable) return;
    if (activeTab) {
      void window.labha.navigate(activeTab.id, url);
    } else {
      void window.labha.createTab(url);
    }
  }

  function togglePanel(panel: PanelTab) {
    setActivePanel((current) => {
      const next = current === panel ? null : panel;
      if (next === "history") void refreshHistory();
      if (next === "bookmarks") void refreshBookmarks();
      return next;
    });
  }

  return (
    <main className="browser">
      <header className="chrome">
        <div className="tab-strip" aria-label="Browser tabs">
          <div className="brand" title="Labha Browser">
            <span className="brand-mark"><Globe2 size={16} strokeWidth={2.2} /></span>
          </div>
          <div className="tabs">
            {tabs.map((tab) => (
              <button
                className={`tab${tab.id === activeTabId ? " active" : ""}`}
                key={tab.id}
                onClick={() => void window.labha.activateTab(tab.id)}
                title={tab.title}
                aria-label={`Switch to ${tab.title}`}
              >
                {tab.isLoading
                  ? <LoaderCircle className="tab-spinner" size={14} />
                  : <Globe2 className="tab-favicon" size={14} />}
                <span className="tab-title">{tab.title || "New tab"}</span>
                <span
                  className="tab-close"
                  role="button"
                  tabIndex={0}
                  aria-label={`Close ${tab.title || "tab"}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    void window.labha.closeTab(tab.id);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      event.stopPropagation();
                      void window.labha.closeTab(tab.id);
                    }
                  }}
                >
                  <X size={13} />
                </span>
              </button>
            ))}
          </div>
          <button className="icon-button new-tab" disabled={!desktopAvailable} onClick={() => void window.labha.createTab()} aria-label="New tab" title="New tab (Ctrl+T)">
            <Plus size={17} />
          </button>
          <div className="window-caption">LABHA <span> BROWSER</span></div>
        </div>

        <div className="toolbar">
          <div className="navigation-buttons">
            <button className="icon-button" disabled={!activeTab?.canGoBack} onClick={() => activeTab && void window.labha.goBack(activeTab.id)} aria-label="Go back" title="Go back (Alt+Left)">
              <ArrowLeft size={17} />
            </button>
            <button className="icon-button" disabled={!activeTab?.canGoForward} onClick={() => activeTab && void window.labha.goForward(activeTab.id)} aria-label="Go forward" title="Go forward (Alt+Right)">
              <ArrowRight size={17} />
            </button>
            <button
              className="icon-button"
              disabled={!activeTab}
              onClick={() => {
                if (!activeTab) return;
                if (activeTab.isLoading) {
                  void window.labha.stop(activeTab.id);
                } else {
                  void window.labha.reload(activeTab.id);
                }
              }}
              aria-label={activeTab?.isLoading ? "Stop loading" : "Reload"}
              title={activeTab?.isLoading ? "Stop loading (Esc)" : "Reload (Ctrl+R)"}
            >
              {activeTab?.isLoading ? <X size={16} /> : <RotateCw size={16} />}
            </button>
          </div>
          <form className={`address-form${error ? " has-error" : ""}`} onSubmit={(event) => void submitAddress(event)}>
            <span className="address-icon" aria-hidden="true">
              {activeTab?.url.startsWith("https:") ? <LockKeyhole size={14} /> : <Search size={15} />}
            </span>
            <input
              ref={addressRef}
              value={address}
              onChange={(event) => {
                setAddress(event.target.value);
                if (error) setError("");
              }}
              onFocus={(event) => event.currentTarget.select()}
              placeholder="Search or enter an address"
              aria-label="Search or enter an address"
              spellCheck={false}
              disabled={!desktopAvailable}
            />
            {activeTab?.url.startsWith("https:") && !activeTab.errorMessage && (
              <span className="security-indicator" aria-label="Secure HTTPS connection" title="Secure HTTPS connection">
                <ShieldCheck size={16} />
              </span>
            )}
            <button
              type="button"
              className={`bookmark-star${activeBookmark ? " active" : ""}`}
              disabled={!desktopAvailable || !activeTab?.url}
              onClick={() => void toggleCurrentBookmark()}
              aria-label={activeBookmark ? "Edit bookmark" : "Bookmark this page"}
              title={activeBookmark ? "Bookmarked — open in Bookmarks" : "Bookmark this page"}
            >
              <Star size={15} fill={activeBookmark ? "currentColor" : "none"} />
            </button>
          </form>
          <div className="toolbar-actions">
            <button
              type="button"
              className={`icon-button${activePanel === "bookmarks" ? " is-active" : ""}`}
              disabled={!desktopAvailable}
              onClick={() => togglePanel("bookmarks")}
              aria-label="Bookmarks manager"
              title="Bookmarks manager"
            >
              <Bookmark size={16} />
            </button>
            <button
              type="button"
              className={`icon-button${activePanel === "history" ? " is-active" : ""}`}
              disabled={!desktopAvailable}
              onClick={() => togglePanel("history")}
              aria-label="Browsing history"
              title="Browsing history"
            >
              <Clock size={16} />
            </button>
            <button
              type="button"
              className={`icon-button${activePanel === "downloads" ? " is-active" : ""}`}
              disabled={!desktopAvailable}
              onClick={() => togglePanel("downloads")}
              aria-label="Download manager"
              title="Download manager"
            >
              <Download size={16} />
              {downloads.some((item) => item.status === "in_progress") && (
                <span className="download-badge" aria-hidden="true" />
              )}
            </button>
          </div>
          <button className="profile-button" disabled={!desktopAvailable} title="Browsing profile" aria-label="Browsing profile">L</button>
        </div>
        <div className="bookmarks-bar" aria-label="Bookmarks bar">
          {barFolders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              className="bookmark-pill folder"
              onClick={() => {
                setSelectedFolderId(folder.id);
                setActivePanel("bookmarks");
              }}
              title={`Open folder ${folder.name}`}
            >
              <Folder size={13} />
              <span>{folder.name}</span>
            </button>
          ))}
          {barBookmarks
            .filter((item) => item.folderId === null)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                className="bookmark-pill"
                onClick={() => openUrlFromLibrary(item.url)}
                title={`${item.title} (${item.url})`}
              >
                <Globe2 size={12} />
                <span>{item.title}</span>
              </button>
            ))}
          {barFolders.length === 0 && barBookmarks.length === 0 && (
            <span className="bookmarks-bar-empty">
              Bookmarks bar — click the star in the address bar to save a page
            </span>
          )}
        </div>
        {error && <div className="address-error" role="alert">{error}</div>}
        {activeTab?.isLoading && (
          <div className="loading-progress" role="progressbar" aria-label="Loading website" />
        )}
      </header>
      <div className="workspace">
        <section ref={contentRef} className="web-content" aria-label="Website content">
          {!desktopAvailable ? (
            <div className="preview-notice">
              <span className="preview-icon"><Globe2 size={24} /></span>
              <strong>Labha Browser preview</strong>
              <span>The interface preview is running in your browser.</span>
              <span>Website tabs and navigation require the Electron desktop app.</span>
            </div>
          ) : !activeTab ? (
            <div className="empty-state">
              <Globe2 size={34} />
              <span>Getting your browser ready…</span>
            </div>
          ) : null}
        </section>
        {activePanel && (
          <LibraryPanel
            activePanel={activePanel}
            onSwitchPanel={(panel) => {
              setActivePanel(panel);
              if (panel === "history") void refreshHistory();
              if (panel === "bookmarks") void refreshBookmarks();
            }}
            onClose={() => setActivePanel(null)}
            folders={folders}
            bookmarks={bookmarks}
            selectedFolderId={selectedFolderId}
            onSelectFolder={setSelectedFolderId}
            bookmarkQuery={bookmarkQuery}
            onBookmarkQueryChange={setBookmarkQuery}
            onAddBookmark={async (input) => {
              await window.labha.addBookmark(input);
              await refreshBookmarks();
            }}
            onUpdateBookmark={async (id, input) => {
              await window.labha.updateBookmark(id, input);
              await refreshBookmarks();
            }}
            onDeleteBookmark={async (id) => {
              await window.labha.deleteBookmark(id);
              await refreshBookmarks();
            }}
            onCreateFolder={async (name) => {
              await window.labha.createBookmarkFolder(name);
              await refreshBookmarks();
            }}
            onRenameFolder={async (id, name) => {
              await window.labha.renameBookmarkFolder(id, name);
              await refreshBookmarks();
            }}
            onDeleteFolder={async (id) => {
              await window.labha.deleteBookmarkFolder(id);
              await refreshBookmarks();
            }}
            history={history}
            historyQuery={historyQuery}
            onHistoryQueryChange={(q) => {
              setHistoryQuery(q);
              void refreshHistory(q);
            }}
            onDeleteHistoryEntry={async (id) => {
              await window.labha.deleteHistoryEntry(id);
              await refreshHistory();
            }}
            onClearHistory={async (period: HistoryClearPeriod) => {
              await window.labha.clearHistory(period);
              await refreshHistory();
            }}
            downloads={downloads}
            onPauseDownload={(id) => window.labha.pauseDownload(id)}
            onResumeDownload={(id) => window.labha.resumeDownload(id)}
            onCancelDownload={(id) => window.labha.cancelDownload(id)}
            onOpenDownloadedFile={(id) => window.labha.openDownloadedFile(id)}
            onOpenDownloadFolder={(id) => window.labha.openDownloadFolder(id)}
            onRemoveDownload={(id) => window.labha.removeDownload(id)}
            onOpenUrl={openUrlFromLibrary}
            currentPageTitle={activeTab?.title ?? ""}
            currentPageUrl={activeTab?.url ?? ""}
          />
        )}
      </div>
    </main>
  );
}
