import type { ClientSettings, HandheldTextSize } from "@t3tools/contracts";
import { use } from "react";

import { getClientSettings, useClientSettings } from "~/hooks/useSettings";
import { useMediaQuery } from "~/hooks/useMediaQuery";
import { OwnerWindowContext } from "~/lib/ownerWindow";

/** Below this, a phone or a narrow window keeps the touch layout. */
const HANDHELD_VIEWPORT = "(min-width: 880px) and (min-height: 480px)";

const REFERENCE_WIDTH = 1280;
const LARGE_SCALE = 1.375;
const COMPACT_RATIO = 0.8;
const COMPACT_MIN_PHYSICAL_WIDTH = 1600;

type Viewport = { readonly width: number; readonly devicePixelRatio: number };

const readViewport = (): Viewport => ({
  width: window.innerWidth,
  devicePixelRatio: window.devicePixelRatio,
});

/** The Steam Deck's 1280 pixel screen is too coarse for the smaller text. */
export function supportsCompactText({ width, devicePixelRatio }: Viewport): boolean {
  return width * devicePixelRatio >= COMPACT_MIN_PHYSICAL_WIDTH;
}

/**
 * Text grows with the window so it keeps its physical size on a 7 inch screen, whatever desktop
 * scaling the device uses.
 */
function handheldTextScale(viewport: Viewport, textSize: HandheldTextSize): number {
  const scale = LARGE_SCALE * Math.min(1.5, Math.max(0.8, viewport.width / REFERENCE_WIDTH));
  return textSize === "compact" && supportsCompactText(viewport) ? scale * COMPACT_RATIO : scale;
}

export function isHandheldActive(settings: ClientSettings = getClientSettings()): boolean {
  return settings.interfaceMode === "handheld" && window.matchMedia(HANDHELD_VIEWPORT).matches;
}

export function readHandheldTextScale(settings: ClientSettings): number {
  return isHandheldActive(settings)
    ? handheldTextScale(readViewport(), settings.handheldTextSize)
    : 1;
}

/** The diff viewer places rows from fixed pixel heights, so they grow in step with its text. */
export function applyHandheldTextScale(root: HTMLElement, scale: number): void {
  const sizes = {
    "--handheld-text-scale": `${scale}`,
    "--diffs-line-height": `${Math.round(20 * scale)}px`,
    "--diff-header-height": `${Math.round(32 * scale)}px`,
  };
  for (const [name, value] of Object.entries(sizes)) {
    if (scale === 1) root.style.removeProperty(name);
    else root.style.setProperty(name, value);
  }
}

/** False in a thread pop-out, which is a desktop window of its own. */
export function useHandheldMode(): boolean {
  const enabled = useClientSettings((settings) => settings.interfaceMode === "handheld");
  const fits = useMediaQuery(HANDHELD_VIEWPORT);
  const inPopout = use(OwnerWindowContext) !== null;
  return enabled && fits && !inPopout;
}

export function useHandheldTextScale(): number {
  const textSize = useClientSettings((settings) => settings.handheldTextSize);
  const active = useHandheldMode();
  return active ? handheldTextScale(readViewport(), textSize) : 1;
}
