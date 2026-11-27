# Labha Browser

A lightweight desktop browser built with Electron, React, TypeScript, and Vite. Websites run in Chromium-backed tabs; the renderer communicates with the Electron main process through a narrowly scoped, context-isolated preload API.

## Requirements

- Node.js 22.12 or newer
- npm

## Get started

```sh
npm install
npm run dev
```

The development command bundles the Electron main and preload processes, starts Vite, and opens the desktop application.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server and launch Labha Browser |
| `npm run build` | Build the Electron processes and production renderer |
| `npm start` | Open the production build |
| `npm test` | Run navigation and URL-safety tests |

## Browser controls

- Open and close tabs; a new tab opens Google.
- Navigate using the address bar; bare domains use HTTPS and other text is searched.
- Website loading is shown in the tab and with an indeterminate progress bar; failed loads get an in-browser error page.
- Use the back, forward, and reload controls.
- Links that open a new window are opened in a new browser tab.
- Keyboard shortcuts: `Ctrl+T` new tab, `Ctrl+W` close tab, `Ctrl+L` focus the address bar, and `Ctrl+R` reload.

## Project layout

```text
electron/
  browser/       Chromium-backed tab management
  security/      Main-process IPC registration
  main.ts        Electron main process
  navigation.ts  Address and search resolution
  preload.ts     Secure renderer bridge
  shared.ts      Shared IPC types
src/
  store/         Zustand browser state
  App.tsx        Browser chrome and controls
  styles.css     Application styling
tests/           Navigation tests
```
