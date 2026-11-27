export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  isLoading: boolean;
  errorMessage?: string;
  canGoBack: boolean;
  canGoForward: boolean;
}

export interface BrowserState {
  tabs: BrowserTab[];
  activeTabId: string;
}

export interface BrowserBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BookmarkFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  folderId: string | null;
  createdAt: number;
}

export interface BookmarksData {
  folders: BookmarkFolder[];
  bookmarks: BookmarkItem[];
}

export interface HistoryEntry {
  id: string;
  url: string;
  title: string;
  visitedAt: number;
}

export type HistoryClearPeriod = "hour" | "day" | "week" | "all";

export type DownloadStatus =
  | "in_progress"
  | "completed"
  | "paused"
  | "cancelled"
  | "failed";

export interface DownloadRecord {
  id: string;
  filename: string;
  url: string;
  savePath: string;
  totalBytes: number;
  receivedBytes: number;
  status: DownloadStatus;
  canPause: boolean;
  canResume: boolean;
  errorMessage?: string;
  createdAt: number;
}

export interface LabhaBrowserAPI {
  getState: () => Promise<BrowserState>;
  createTab: (url?: string) => Promise<void>;
  closeTab: (id: string) => Promise<void>;
  activateTab: (id: string) => Promise<void>;
  navigate: (id: string, input: string) => Promise<void>;
  goBack: (id: string) => Promise<void>;
  goForward: (id: string) => Promise<void>;
  reload: (id: string) => Promise<void>;
  stop: (id: string) => Promise<void>;
  nextTab: (reverse?: boolean) => Promise<void>;
  setContentBounds: (bounds: BrowserBounds) => void;
  onStateChange: (callback: (state: BrowserState) => void) => () => void;
  onFocusAddress: (callback: () => void) => () => void;
  getBookmarks: (query?: string) => Promise<BookmarksData>;
  addBookmark: (input: {
    title: string;
    url: string;
    folderId?: string | null;
  }) => Promise<BookmarkItem>;
  updateBookmark: (
    id: string,
    input: { title: string; url: string; folderId?: string | null },
  ) => Promise<BookmarkItem>;
  deleteBookmark: (id: string) => Promise<void>;
  createBookmarkFolder: (name: string) => Promise<BookmarkFolder>;
  renameBookmarkFolder: (id: string, name: string) => Promise<BookmarkFolder>;
  deleteBookmarkFolder: (id: string) => Promise<void>;
  getHistory: (query?: string) => Promise<HistoryEntry[]>;
  deleteHistoryEntry: (id: string) => Promise<void>;
  clearHistory: (period: HistoryClearPeriod) => Promise<void>;
  getDownloads: () => Promise<DownloadRecord[]>;
  pauseDownload: (id: string) => Promise<void>;
  resumeDownload: (id: string) => Promise<void>;
  cancelDownload: (id: string) => Promise<void>;
  openDownloadedFile: (id: string) => Promise<string>;
  openDownloadFolder: (id: string) => Promise<void>;
  removeDownload: (id: string) => Promise<void>;
  onDownloadsChange: (callback: (downloads: DownloadRecord[]) => void) => () => void;
}

declare global {
  interface Window {
    labha: LabhaBrowserAPI;
  }
}
