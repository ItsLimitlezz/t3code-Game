import { create } from "zustand";

import type { PadButton } from "./gamepadInput";

/** A full-screen handheld layer drawn over the app. */
export type HandheldLayer = "wheel" | "board" | "pull-requests";

/** What the buttons act on right now, so the hint bar can say it. */
export type HandheldScene =
  | "talk"
  | "wheel"
  | "board"
  | "pull-requests"
  | "layer"
  | "comment"
  | "changes"
  | "panel"
  | "terminal"
  | "approval"
  | "draft"
  | "chat";

interface HandheldState {
  readonly layer: HandheldLayer | null;
  readonly wheelIndex: number | null;
  readonly talking: boolean;
  /** The button whose press-and-hold action is filling up. */
  readonly holding: PadButton | null;
  readonly scene: HandheldScene;
  /** A focused control A would press, as opposed to a text field or nothing. */
  readonly canSelect: boolean;
  readonly hasDraft: boolean;
  /** Browsers report a controller only after one of its buttons is pressed. */
  readonly padConnected: boolean;
}

export const useHandheldStore = create<HandheldState>(() => ({
  layer: null,
  wheelIndex: null,
  talking: false,
  holding: null,
  scene: "chat",
  canSelect: false,
  hasDraft: false,
  padConnected: false,
}));
