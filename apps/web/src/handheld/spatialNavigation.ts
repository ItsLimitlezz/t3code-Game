import { TYPE_TO_FOCUS_FLOATING_LAYER_SELECTOR } from "~/components/chat/composerFocusRedirect";

import type { PadDirection } from "./gamepadInput";

const FOCUSABLE = [
  "a[href]",
  "button:not(:disabled)",
  "input:not(:disabled):not([type=hidden])",
  "textarea:not(:disabled)",
  "select:not(:disabled)",
  "summary",
  '[role="button"]',
  '[role="tab"]',
  '[role="switch"]',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/**
 * Menus, pickers and the command palette move their own highlight with the arrow keys. A closed
 * select is left out, since an arrow key would open it on the way past.
 */
const KEY_DRIVEN =
  '[role="menu"],[role="listbox"],[role="grid"],input[role="combobox"],[role="combobox"][aria-expanded="true"]';

const ARROW_KEYS: Record<PadDirection, string> = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
};

const isShown = (element: Element) =>
  element.checkVisibility({ visibilityProperty: true }) && element.closest("[inert]") === null;

export function topLayer(): HTMLElement | null {
  const layers = [...document.querySelectorAll<HTMLElement>(TYPE_TO_FOCUS_FLOATING_LAYER_SELECTOR)];
  return layers.findLast(isShown) ?? null;
}

export function sendKey(key: string, target: Element = document.activeElement ?? document.body) {
  const init = { key, code: key, bubbles: true, cancelable: true, composed: true };
  const handled = !target.dispatchEvent(new KeyboardEvent("keydown", init));
  target.dispatchEvent(new KeyboardEvent("keyup", init));
  return handled;
}

export function isTextField(element: Element | null): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    (element.isContentEditable ||
      element instanceof HTMLTextAreaElement ||
      (element instanceof HTMLInputElement &&
        !["button", "checkbox", "radio", "range", "submit"].includes(element.type)))
  );
}

function isKeyDriven(layer: HTMLElement | null, active: Element | null): boolean {
  if (layer === null) return false;
  if (layer.matches(KEY_DRIVEN)) return true;
  if (active === null || !layer.contains(active)) return layer.querySelector(KEY_DRIVEN) !== null;
  return active.closest(KEY_DRIVEN) !== null;
}

// A controller reaches a control the pointer reveals on hover by focusing it, so opacity is no bar.
function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((element) => {
    if (!isShown(element) || element.closest('[aria-hidden="true"]') !== null) return false;
    if (element.hasAttribute("data-base-ui-focus-guard") || element.tabIndex < -1) return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 4 && rect.height > 4;
  });
}

const LEAVE_ROW_COST_PX = 10_000;

const overlap = (aStart: number, aEnd: number, bStart: number, bEnd: number) =>
  Math.min(aEnd, bEnd) - Math.max(aStart, bStart);

/** Distance to `to` when moving in `direction`, or null when it does not lie that way. */
function travel(from: DOMRect, to: DOMRect, direction: PadDirection): number | null {
  const vertical = direction === "up" || direction === "down";
  const forward = direction === "down" || direction === "right";
  const [fromNear, fromFar, toNear, toFar] = vertical
    ? [from.top, from.bottom, to.top, to.bottom]
    : [from.left, from.right, to.left, to.right];
  const gap = forward ? toNear - fromFar : fromNear - toFar;
  const advance = forward
    ? (toNear + toFar) / 2 - (fromNear + fromFar) / 2
    : (fromNear + fromFar) / 2 - (toNear + toFar) / 2;
  if (advance <= 2 || gap < -Math.min(from.height, to.height, from.width, to.width) * 0.75)
    return null;
  const shared = vertical
    ? overlap(from.left, from.right, to.left, to.right)
    : overlap(from.top, from.bottom, to.top, to.bottom);
  // Sideways moves leave their row only when nothing else is in it.
  const leavesRow = !vertical && shared <= 0;
  return Math.max(0, gap) + (shared > 0 ? 0 : -shared * 2) + (leavesRow ? LEAVE_ROW_COST_PX : 0);
}

function nearest(
  from: DOMRect,
  candidates: readonly HTMLElement[],
  direction: PadDirection,
): HTMLElement | null {
  let best: HTMLElement | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    const distance = travel(from, candidate.getBoundingClientRect(), direction);
    if (distance === null || distance >= bestDistance) continue;
    best = candidate;
    bestDistance = distance;
  }
  return best;
}

export function moveFocus(direction: PadDirection, fallbackRoot: HTMLElement): void {
  const layer = topLayer();
  const active = document.activeElement;
  if (isKeyDriven(layer, active)) {
    sendKey(
      ARROW_KEYS[direction],
      layer?.contains(active) ? (active ?? layer) : (layer ?? undefined),
    );
    return;
  }
  const root = layer ?? fallbackRoot;
  const candidates = focusables(root);
  // A dialog focuses its own frame when it opens, which is no place to move from.
  const isFrame = active === root || candidates.some((candidate) => active?.contains(candidate));
  const current =
    active instanceof HTMLElement &&
    active !== document.body &&
    root.contains(active) &&
    (candidates.includes(active) || !isFrame)
      ? active
      : null;
  const rootRect = root.getBoundingClientRect();
  // With nothing focused, up starts from the bottom edge and every other direction from the top.
  const from =
    current?.getBoundingClientRect() ??
    (direction === "up"
      ? new DOMRect(rootRect.left, rootRect.bottom, rootRect.width, 0)
      : new DOMRect(rootRect.left, rootRect.top, rootRect.width, 0));
  const others = candidates.filter(
    (candidate) => candidate !== current && !current?.contains(candidate),
  );
  const next = nearest(from, others, current === null && direction !== "up" ? "down" : direction);
  if (next === null) {
    if (direction === "up" || direction === "down") scrollBy(direction === "up" ? -160 : 160);
    return;
  }
  next.focus({ preventScroll: true });
  next.scrollIntoView({ block: "nearest", inline: "nearest" });
}

/** Presses the highlighted option, or the focused control. */
export function activateFocused(): boolean {
  const layer = topLayer();
  const active = document.activeElement;
  if (layer !== null && isKeyDriven(layer, active)) {
    if (isTextField(active)) return sendKey("Enter", active);
    const highlighted = layer.querySelector<HTMLElement>("[data-highlighted]");
    if (highlighted) {
      highlighted.click();
      return true;
    }
  }
  if (isTextField(active) || active === document.body) return false;
  if (!(active instanceof HTMLElement)) return false;
  active.click();
  return true;
}

function deepElementFromPoint(x: number, y: number): Element | null {
  let element = document.elementFromPoint(x, y);
  while (element?.shadowRoot) {
    const inner = element.shadowRoot.elementFromPoint(x, y);
    if (inner === null || inner === element) break;
    element = inner;
  }
  return element;
}

function scrollParent(start: Element | null): HTMLElement | null {
  let node: Node | null = start;
  while (node !== null) {
    if (node instanceof HTMLElement && node.scrollHeight > node.clientHeight + 1) {
      const { overflowY } = getComputedStyle(node);
      if (overflowY === "auto" || overflowY === "scroll") return node;
    }
    node = node.parentNode instanceof ShadowRoot ? node.parentNode.host : node.parentNode;
  }
  return null;
}

/** Scrolls what the user is looking at: the open layer, else the pane in the middle of the page. */
export function scrollBy(deltaY: number): void {
  const rect = (topLayer() ?? document.documentElement).getBoundingClientRect();
  const x = rect.left + rect.width * 0.6;
  const y = rect.top + rect.height * 0.5;
  const hit = deepElementFromPoint(x, y);
  // Panes that follow new output, and the terminal, learn that the user is scrolling from this.
  const wheel = new WheelEvent("wheel", {
    deltaY,
    clientX: x,
    clientY: y,
    bubbles: true,
    cancelable: true,
    composed: true,
  });
  if (hit !== null && !hit.dispatchEvent(wheel)) return;
  scrollParent(hit)?.scrollBy({ top: deltaY });
}
