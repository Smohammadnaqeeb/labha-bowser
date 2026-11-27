import { create } from "zustand";
import type { BrowserState } from "../../electron/shared";

interface BrowserStore extends BrowserState {
  setState: (state: BrowserState) => void;
}

export const useBrowserStore = create<BrowserStore>((set) => ({
  tabs: [],
  activeTabId: "",
  setState: (state) => set(state),
}));
