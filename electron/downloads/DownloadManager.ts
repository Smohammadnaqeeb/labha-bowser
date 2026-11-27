import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { app, shell, type BrowserWindow, type DownloadItem } from "electron";
import type { DownloadRecord, DownloadStatus } from "../shared";
import type { BrowserDatabase } from "../storage/BrowserDatabase";

interface ActiveDownload {
  item: DownloadItem;
  record: DownloadRecord;
}

function createUniqueSavePath(directory: string, filename: string): string {
  const safeName = path.basename(filename || "download");
  const parsed = path.parse(safeName);
  let candidate = path.join(directory, safeName);
  let counter = 1;
  while (fs.existsSync(candidate)) {
    candidate = path.join(directory, `${parsed.name} (${counter})${parsed.ext}`);
    counter += 1;
  }
  return candidate;
}

export class DownloadManager {
  private readonly active = new Map<string, ActiveDownload>();
  private readonly willDownloadHandler: (
    event: Electron.Event,
    item: DownloadItem,
  ) => void;

  constructor(
    private readonly window: BrowserWindow,
    private readonly database: BrowserDatabase,
    private readonly onChange: (downloads: DownloadRecord[]) => void,
  ) {
    this.willDownloadHandler = (_event, item) => {
      this.handleWillDownload(item);
    };
    this.window.webContents.session.on("will-download", this.willDownloadHandler);
  }

  getDownloads(): DownloadRecord[] {
    return this.database.getDownloads().map((record) => {
      const activeEntry = this.active.get(record.id);
      return activeEntry ? { ...activeEntry.record } : record;
    });
  }

  pause(id: string): void {
    const entry = this.active.get(id);
    if (!entry || entry.item.isPaused()) return;
    entry.item.pause();
    this.syncActiveRecord(entry, "paused");
    this.emitChange();
  }

  resume(id: string): void {
    const entry = this.active.get(id);
    if (!entry || !entry.item.canResume()) return;
    entry.item.resume();
    this.syncActiveRecord(entry, "in_progress");
    this.emitChange();
  }

  cancel(id: string): void {
    const entry = this.active.get(id);
    if (!entry) return;
    entry.item.cancel();
  }

  async openFile(id: string): Promise<string> {
    const record = this.getDownloads().find((item) => item.id === id);
    if (!record || record.status !== "completed") {
      return "Download is not completed.";
    }
    return shell.openPath(record.savePath);
  }

  openFolder(id: string): void {
    const record = this.getDownloads().find((item) => item.id === id);
    if (!record) return;
    if (fs.existsSync(record.savePath)) {
      shell.showItemInFolder(record.savePath);
    } else {
      void shell.openPath(path.dirname(record.savePath));
    }
  }

  remove(id: string): void {
    const entry = this.active.get(id);
    if (entry) {
      this.active.delete(id);
      entry.item.cancel();
    }
    this.database.deleteDownload(id);
    this.emitChange();
  }

  destroy(): void {
    this.window.webContents.session.removeListener(
      "will-download",
      this.willDownloadHandler,
    );
    for (const entry of this.active.values()) {
      entry.item.cancel();
    }
    this.active.clear();
  }

  private handleWillDownload(item: DownloadItem): void {
    const id = randomUUID();
    const downloadsDir = app.getPath("downloads");
    const savePath = createUniqueSavePath(downloadsDir, item.getFilename());
    item.setSavePath(savePath);

    const record: DownloadRecord = {
      id,
      filename: path.basename(savePath),
      url: item.getURL(),
      savePath,
      totalBytes: item.getTotalBytes(),
      receivedBytes: item.getReceivedBytes(),
      status: "in_progress",
      canPause: true,
      canResume: false,
      createdAt: Date.now(),
    };

    const entry: ActiveDownload = { item, record };
    this.active.set(id, entry);
    this.database.saveDownload(record);
    this.emitChange();

    item.on("updated", (_event, state) => {
      if (!this.active.has(id)) return;
      if (state === "interrupted") {
        const status: DownloadStatus = item.canResume() ? "paused" : "failed";
        this.syncActiveRecord(
          entry,
          status,
          status === "failed" ? "Download interrupted." : undefined,
        );
      } else if (state === "progressing") {
        this.syncActiveRecord(entry, item.isPaused() ? "paused" : "in_progress");
      }
      this.emitChange();
    });

    item.once("done", (_event, state) => {
      if (!this.active.has(id)) return;
      this.active.delete(id);
      if (state === "completed") {
        entry.record.status = "completed";
        entry.record.receivedBytes =
          item.getTotalBytes() || item.getReceivedBytes();
        entry.record.totalBytes = item.getTotalBytes() || entry.record.receivedBytes;
        entry.record.errorMessage = undefined;
      } else if (state === "cancelled") {
        entry.record.status = "cancelled";
      } else {
        entry.record.status = "failed";
        entry.record.errorMessage = "Download failed.";
      }
      entry.record.canPause = false;
      entry.record.canResume = false;
      this.database.saveDownload(entry.record);
      this.emitChange();
    });
  }

  private syncActiveRecord(
    entry: ActiveDownload,
    status: DownloadStatus,
    errorMessage?: string,
  ): void {
    entry.record.status = status;
    entry.record.receivedBytes = entry.item.getReceivedBytes();
    entry.record.totalBytes = entry.item.getTotalBytes();
    entry.record.canPause = status === "in_progress" && !entry.item.isPaused();
    entry.record.canResume = status === "paused" && entry.item.canResume();
    entry.record.errorMessage = errorMessage;
    this.database.saveDownload(entry.record);
  }

  private emitChange(): void {
    if (!this.window.isDestroyed()) {
      this.onChange(this.getDownloads());
    }
  }
}
