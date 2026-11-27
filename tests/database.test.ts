import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BrowserDatabase } from "../electron/storage/BrowserDatabase";

describe("BrowserDatabase", () => {
  let db: BrowserDatabase;

  beforeEach(() => {
    db = new BrowserDatabase(":memory:");
  });

  afterEach(() => {
    db.close();
  });

  describe("bookmarks and folders", () => {
    it("creates folders, adds/edits/searches/deletes bookmarks, and moves items to root when a folder is deleted", () => {
      const folder = db.createBookmarkFolder("Reading");
      const renamed = db.renameBookmarkFolder(folder.id, "Tech Reading");
      expect(renamed.name).toBe("Tech Reading");

      const bookmark = db.addBookmark({
        title: "Example",
        url: "example.com",
        folderId: folder.id,
      });
      expect(bookmark.url).toBe("https://example.com/");
      expect(bookmark.folderId).toBe(folder.id);

      const updated = db.updateBookmark(bookmark.id, {
        title: "Example Docs",
        url: "https://example.com/docs",
        folderId: folder.id,
      });
      expect(updated.title).toBe("Example Docs");
      expect(updated.url).toBe("https://example.com/docs");

      expect(db.getBookmarks("docs").bookmarks).toHaveLength(1);
      expect(db.getBookmarks("missing").bookmarks).toHaveLength(0);

      db.deleteBookmarkFolder(folder.id);
      const afterFolderDelete = db.getBookmarks();
      expect(afterFolderDelete.folders).toHaveLength(0);
      expect(afterFolderDelete.bookmarks[0]?.folderId).toBeNull();

      db.deleteBookmark(bookmark.id);
      expect(db.getBookmarks().bookmarks).toHaveLength(0);
    });

    it("rejects unsafe bookmark URLs", () => {
      expect(() =>
        db.addBookmark({ title: "Bad", url: "javascript:alert(1)" }),
      ).toThrow("Only HTTP and HTTPS");
    });
  });

  describe("browsing history", () => {
    it("records web visits, updates recent titles, searches, and deletes individual entries", () => {
      const entry = db.recordVisit("https://example.com/", "Loading", 1000);
      expect(entry).not.toBeNull();
      db.updateRecentVisitTitle("https://example.com/", "Example Domain");

      db.recordVisit("file:///C:/secret.txt", "Local", 2000);
      db.recordVisit("https://news.ycombinator.com/", "Hacker News", 10_000);

      const all = db.getHistory();
      expect(all).toHaveLength(2);
      expect(all[0]?.title).toBe("Hacker News");
      expect(all[1]?.title).toBe("Example Domain");

      expect(db.getHistory("example")).toHaveLength(1);

      db.deleteHistoryEntry(all[0]!.id);
      expect(db.getHistory()).toHaveLength(1);
    });

    it("clears history for selected time periods", () => {
      const now = 10_000_000_000;
      db.recordVisit("https://old.example.com/", "Old", now - 10 * 24 * 60 * 60 * 1000);
      db.recordVisit("https://week.example.com/", "Week", now - 3 * 24 * 60 * 60 * 1000);
      db.recordVisit("https://day.example.com/", "Day", now - 2 * 60 * 60 * 1000);
      db.recordVisit("https://hour.example.com/", "Hour", now - 10 * 60 * 1000);

      db.clearHistory("hour", now);
      expect(db.getHistory().map((h) => h.title)).toEqual(["Day", "Week", "Old"]);

      db.clearHistory("day", now);
      expect(db.getHistory().map((h) => h.title)).toEqual(["Week", "Old"]);

      db.clearHistory("week", now);
      expect(db.getHistory().map((h) => h.title)).toEqual(["Old"]);

      db.clearHistory("all", now);
      expect(db.getHistory()).toHaveLength(0);
    });
  });

  describe("downloads", () => {
    it("saves, updates, lists, and deletes download records", () => {
      db.saveDownload({
        id: "dl-1",
        filename: "archive.zip",
        url: "https://example.com/archive.zip",
        savePath: "C:\\Downloads\\archive.zip",
        totalBytes: 2048,
        receivedBytes: 1024,
        status: "in_progress",
        canPause: true,
        canResume: false,
        createdAt: 1000,
      });

      db.saveDownload({
        id: "dl-1",
        filename: "archive.zip",
        url: "https://example.com/archive.zip",
        savePath: "C:\\Downloads\\archive.zip",
        totalBytes: 2048,
        receivedBytes: 2048,
        status: "completed",
        canPause: false,
        canResume: false,
        createdAt: 1000,
      });

      const list = db.getDownloads();
      expect(list).toHaveLength(1);
      expect(list[0]?.status).toBe("completed");
      expect(list[0]?.receivedBytes).toBe(2048);

      db.deleteDownload("dl-1");
      expect(db.getDownloads()).toHaveLength(0);
    });
  });
});
