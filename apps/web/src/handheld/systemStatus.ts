import { useSyncExternalStore } from "react";

interface BatteryManagerLike extends EventTarget {
  readonly charging: boolean;
  readonly level: number;
}

export interface BatteryStatus {
  readonly percent: number;
  readonly charging: boolean;
}

let status: BatteryStatus | null = null;
let battery: Promise<BatteryManagerLike | null> | null = null;

// Only Chromium reports the battery; elsewhere the top bar leaves it out.
function readBattery(): Promise<BatteryManagerLike | null> {
  const source = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };
  battery ??= source.getBattery?.().catch(() => null) ?? Promise.resolve(null);
  return battery;
}

function subscribeBattery(listener: () => void): () => void {
  const abort = new AbortController();
  void readBattery().then((manager) => {
    if (manager === null || abort.signal.aborted) return;
    const update = () => {
      status = { percent: Math.round(manager.level * 100), charging: manager.charging };
      listener();
    };
    manager.addEventListener("levelchange", update, { signal: abort.signal });
    manager.addEventListener("chargingchange", update, { signal: abort.signal });
    update();
  });
  return () => abort.abort();
}

export function useBattery(): BatteryStatus | null {
  return useSyncExternalStore(subscribeBattery, () => status);
}

function subscribeWindowFullscreen(listener: () => void): () => void {
  return window.desktopBridge?.onWindowFullscreenStateChange?.(() => listener()) ?? (() => {});
}

/** Whether the desktop window fills the screen, which hides its own minimize and close buttons. */
export function useWindowFullscreen(): boolean {
  return useSyncExternalStore(
    subscribeWindowFullscreen,
    () => window.desktopBridge?.getWindowFullscreenState?.() ?? false,
  );
}

export async function toggleFullscreen(): Promise<void> {
  const bridge = window.desktopBridge;
  if (bridge?.setWindowFullscreen) {
    await bridge.setWindowFullscreen(!bridge.getWindowFullscreenState());
    return;
  }
  await setFullscreen(document.fullscreenElement === null);
}

/** A browser refuses without a recent tap, click or key press; the window then stays as it is. */
export async function setFullscreen(fullscreen: boolean): Promise<void> {
  const bridge = window.desktopBridge;
  if (bridge?.setWindowFullscreen) {
    await bridge.setWindowFullscreen(fullscreen);
  } else if (fullscreen) {
    await document.documentElement.requestFullscreen?.().catch(() => undefined);
  } else if (document.fullscreenElement !== null) {
    await document.exitFullscreen().catch(() => undefined);
  }
}
