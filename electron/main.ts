import { app, BrowserWindow } from "electron";
import path from "node:path";
import { registerBrowserIpc, unregisterBrowserIpc } from "./security/ipc";
import { BrowserDatabase } from "./storage/BrowserDatabase";

const currentDirectory = __dirname;

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 720,
    minHeight: 480,
    backgroundColor: "#101311",
    title: "Labha Browser",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(currentDirectory, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const database = new BrowserDatabase(
    path.join(app.getPath("userData"), "labha-browser.sqlite"),
  );
  const { tabs, downloads } = registerBrowserIpc(window, database);
  window.on("closed", () => {
    tabs.destroy();
    downloads.destroy();
    database.close();
    unregisterBrowserIpc();
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void window.loadURL(devServerUrl);
  } else {
    void window.loadFile(path.join(currentDirectory, "..", "dist", "index.html"));
  }

  window.webContents.once("did-finish-load", () => tabs.createTab());
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
