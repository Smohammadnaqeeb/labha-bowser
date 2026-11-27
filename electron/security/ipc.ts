import { ipcMain, type BrowserWindow } from "electron";
import type { BrowserBounds, HistoryClearPeriod } from "../shared";
import { BrowserTabs } from "../browser/BrowserTabs";
import { DownloadManager } from "../downloads/DownloadManager";
import type { BrowserDatabase } from "../storage/BrowserDatabase";

export function registerBrowserIpc(
  window: BrowserWindow,
  database: BrowserDatabase,
): { tabs: BrowserTabs; downloads: DownloadManager } {
  const tabs = new BrowserTabs(
    window,
    (state) => {
      if (!window.isDestroyed()) {
        window.webContents.send("browser:state-changed", state);
      }
    },
    database,
  );
  const downloads = new DownloadManager(window, database, (records) => {
    if (!window.isDestroyed()) {
      window.webContents.send("downloads:changed", records);
    }
  });

  ipcMain.handle("browser:get-state", () => tabs.getState());
  ipcMain.handle("browser:create-tab", (_event, url?: string) => tabs.createTab(url));
  ipcMain.handle("browser:close-tab", (_event, id: string) => tabs.closeTab(id));
  ipcMain.handle("browser:activate-tab", (_event, id: string) => tabs.activateTab(id));
  ipcMain.handle("browser:navigate", (_event, id: string, input: string) =>
    tabs.navigate(id, input),
  );
  ipcMain.handle("browser:go-back", (_event, id: string) => tabs.goBack(id));
  ipcMain.handle("browser:go-forward", (_event, id: string) => tabs.goForward(id));
  ipcMain.handle("browser:reload", (_event, id: string) => tabs.reload(id));
  ipcMain.handle("browser:stop", (_event, id: string) => tabs.stop(id));
  ipcMain.handle("browser:next-tab", (_event, reverse?: boolean) => tabs.nextTab(reverse));
  ipcMain.on("browser:set-content-bounds", (_event, bounds: BrowserBounds) =>
    tabs.setContentBounds(bounds),
  );

  ipcMain.handle("bookmarks:list", (_event, query?: string) =>
    database.getBookmarks(query),
  );
  ipcMain.handle(
    "bookmarks:add",
    (_event, input: { title: string; url: string; folderId?: string | null }) =>
      database.addBookmark(input),
  );
  ipcMain.handle(
    "bookmarks:update",
    (
      _event,
      id: string,
      input: { title: string; url: string; folderId?: string | null },
    ) => database.updateBookmark(id, input),
  );
  ipcMain.handle("bookmarks:delete", (_event, id: string) =>
    database.deleteBookmark(id),
  );
  ipcMain.handle("bookmarks:create-folder", (_event, name: string) =>
    database.createBookmarkFolder(name),
  );
  ipcMain.handle("bookmarks:rename-folder", (_event, id: string, name: string) =>
    database.renameBookmarkFolder(id, name),
  );
  ipcMain.handle("bookmarks:delete-folder", (_event, id: string) =>
    database.deleteBookmarkFolder(id),
  );

  ipcMain.handle("history:list", (_event, query?: string) =>
    database.getHistory(query),
  );
  ipcMain.handle("history:delete", (_event, id: string) =>
    database.deleteHistoryEntry(id),
  );
  ipcMain.handle("history:clear", (_event, period: HistoryClearPeriod) =>
    database.clearHistory(period),
  );

  ipcMain.handle("downloads:list", () => downloads.getDownloads());
  ipcMain.handle("downloads:pause", (_event, id: string) => downloads.pause(id));
  ipcMain.handle("downloads:resume", (_event, id: string) => downloads.resume(id));
  ipcMain.handle("downloads:cancel", (_event, id: string) => downloads.cancel(id));
  ipcMain.handle("downloads:open-file", (_event, id: string) =>
    downloads.openFile(id),
  );
  ipcMain.handle("downloads:open-folder", (_event, id: string) =>
    downloads.openFolder(id),
  );
  ipcMain.handle("downloads:remove", (_event, id: string) => downloads.remove(id));

  return { tabs, downloads };
}

export function unregisterBrowserIpc(): void {
  ipcMain.removeHandler("browser:get-state");
  ipcMain.removeHandler("browser:create-tab");
  ipcMain.removeHandler("browser:close-tab");
  ipcMain.removeHandler("browser:activate-tab");
  ipcMain.removeHandler("browser:navigate");
  ipcMain.removeHandler("browser:go-back");
  ipcMain.removeHandler("browser:go-forward");
  ipcMain.removeHandler("browser:reload");
  ipcMain.removeHandler("browser:stop");
  ipcMain.removeHandler("browser:next-tab");
  ipcMain.removeAllListeners("browser:set-content-bounds");
  ipcMain.removeHandler("bookmarks:list");
  ipcMain.removeHandler("bookmarks:add");
  ipcMain.removeHandler("bookmarks:update");
  ipcMain.removeHandler("bookmarks:delete");
  ipcMain.removeHandler("bookmarks:create-folder");
  ipcMain.removeHandler("bookmarks:rename-folder");
  ipcMain.removeHandler("bookmarks:delete-folder");
  ipcMain.removeHandler("history:list");
  ipcMain.removeHandler("history:delete");
  ipcMain.removeHandler("history:clear");
  ipcMain.removeHandler("downloads:list");
  ipcMain.removeHandler("downloads:pause");
  ipcMain.removeHandler("downloads:resume");
  ipcMain.removeHandler("downloads:cancel");
  ipcMain.removeHandler("downloads:open-file");
  ipcMain.removeHandler("downloads:open-folder");
  ipcMain.removeHandler("downloads:remove");
}
