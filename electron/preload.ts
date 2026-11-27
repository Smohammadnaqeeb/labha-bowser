import { contextBridge, ipcRenderer } from "electron";
import type {
  BrowserBounds,
  BrowserState,
  DownloadRecord,
  HistoryClearPeriod,
  LabhaBrowserAPI,
} from "./shared";

const api: LabhaBrowserAPI = {
  getState: () => ipcRenderer.invoke("browser:get-state"),
  createTab: (url) => ipcRenderer.invoke("browser:create-tab", url),
  closeTab: (id) => ipcRenderer.invoke("browser:close-tab", id),
  activateTab: (id) => ipcRenderer.invoke("browser:activate-tab", id),
  navigate: (id, input) => ipcRenderer.invoke("browser:navigate", id, input),
  goBack: (id) => ipcRenderer.invoke("browser:go-back", id),
  goForward: (id) => ipcRenderer.invoke("browser:go-forward", id),
  reload: (id) => ipcRenderer.invoke("browser:reload", id),
  stop: (id) => ipcRenderer.invoke("browser:stop", id),
  nextTab: (reverse) => ipcRenderer.invoke("browser:next-tab", reverse),
  setContentBounds: (bounds: BrowserBounds) =>
    ipcRenderer.send("browser:set-content-bounds", bounds),
  onStateChange: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, state: BrowserState) =>
      callback(state);
    ipcRenderer.on("browser:state-changed", listener);
    return () => ipcRenderer.removeListener("browser:state-changed", listener);
  },
  onFocusAddress: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("browser:focus-address", listener);
    return () => ipcRenderer.removeListener("browser:focus-address", listener);
  },
  getBookmarks: (query) => ipcRenderer.invoke("bookmarks:list", query),
  addBookmark: (input) => ipcRenderer.invoke("bookmarks:add", input),
  updateBookmark: (id, input) => ipcRenderer.invoke("bookmarks:update", id, input),
  deleteBookmark: (id) => ipcRenderer.invoke("bookmarks:delete", id),
  createBookmarkFolder: (name) => ipcRenderer.invoke("bookmarks:create-folder", name),
  renameBookmarkFolder: (id, name) =>
    ipcRenderer.invoke("bookmarks:rename-folder", id, name),
  deleteBookmarkFolder: (id) => ipcRenderer.invoke("bookmarks:delete-folder", id),
  getHistory: (query) => ipcRenderer.invoke("history:list", query),
  deleteHistoryEntry: (id) => ipcRenderer.invoke("history:delete", id),
  clearHistory: (period: HistoryClearPeriod) =>
    ipcRenderer.invoke("history:clear", period),
  getDownloads: () => ipcRenderer.invoke("downloads:list"),
  pauseDownload: (id) => ipcRenderer.invoke("downloads:pause", id),
  resumeDownload: (id) => ipcRenderer.invoke("downloads:resume", id),
  cancelDownload: (id) => ipcRenderer.invoke("downloads:cancel", id),
  openDownloadedFile: (id) => ipcRenderer.invoke("downloads:open-file", id),
  openDownloadFolder: (id) => ipcRenderer.invoke("downloads:open-folder", id),
  removeDownload: (id) => ipcRenderer.invoke("downloads:remove", id),
  onDownloadsChange: (callback) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      downloads: DownloadRecord[],
    ) => callback(downloads);
    ipcRenderer.on("downloads:changed", listener);
    return () => ipcRenderer.removeListener("downloads:changed", listener);
  },
};

contextBridge.exposeInMainWorld("labha", api);
