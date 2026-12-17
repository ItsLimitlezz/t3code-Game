export type PadButton =
  | "a"
  | "b"
  | "x"
  | "y"
  | "lb"
  | "rb"
  | "lt"
  | "rt"
  | "view"
  | "menu"
  | "l3"
  | "r3"
  | "up"
  | "down"
  | "left"
  | "right";

export type PadDirection = "up" | "down" | "left" | "right";

// Index order of the W3C "standard" gamepad mapping.
const STANDARD_BUTTONS: ReadonlyArray<PadButton> = [
  "a",
  "b",
  "x",
  "y",
  "lb",
  "rb",
  "lt",
  "rt",
  "view",
  "menu",
  "l3",
  "r3",
  "up",
  "down",
  "left",
  "right",
];
const DIRECTIONS: ReadonlySet<PadButton> = new Set(["up", "down", "left", "right"]);

export const isPadDirection = (button: PadButton): button is PadDirection => DIRECTIONS.has(button);

export interface PadSticks {
  readonly left: { readonly x: number; readonly y: number };
  readonly right: { readonly x: number; readonly y: number };
  readonly elapsedMs: number;
}

export interface PadListener {
  readonly press: (button: PadButton, repeat: boolean) => void;
  readonly release: (button: PadButton) => void;
  readonly sticks: (sticks: PadSticks) => void;
  /** The window lost focus or the controller left: nothing that was held counts as released. */
  readonly interrupt: () => void;
  readonly connectedChange: (connected: boolean) => void;
}

const POLL_INTERVAL_MS = 16;
// A trigger or stick must pass the first value to press and fall under the second to release.
const PRESS_AT = 0.5;
const RELEASE_AT = 0.3;
const STICK_DEADZONE = 0.18;
const REPEAT_DELAY_MS = 360;
const REPEAT_INTERVAL_MS = 95;

const deadzone = (value: number | undefined) =>
  value === undefined || Math.abs(value) < STICK_DEADZONE ? 0 : value;

// Steam exposes both the built-in pad and a virtual copy, so every pad is read as one.
function readPads(): Gamepad[] {
  return [...navigator.getGamepads()].filter(
    (pad): pad is Gamepad => pad !== null && pad.connected && pad.buttons.length >= 16,
  );
}

/**
 * Polls controllers on a timer, not per animation frame, so an idle controller never asks the
 * browser for frames. It stops while the window is hidden or unfocused: the same controller may be
 * playing a game then.
 */
export function startGamepadInput(listener: PadListener): () => void {
  const held = new Map<PadButton, { repeatAt: number }>();
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastPollAt = 0;
  let connected = false;
  // The first read after a start only records what is already held.
  let primed = false;

  const isDown = (pads: readonly Gamepad[], button: PadButton, index: number): boolean => {
    const threshold = held.has(button) ? RELEASE_AT : PRESS_AT;
    for (const pad of pads) {
      const state = pad.buttons[index];
      if (state && state.value > threshold) return true;
      const x = pad.axes[0] ?? 0;
      const y = pad.axes[1] ?? 0;
      const horizontal = Math.abs(x) > Math.abs(y);
      if (button === "left" && horizontal && -x > threshold) return true;
      if (button === "right" && horizontal && x > threshold) return true;
      if (button === "up" && !horizontal && -y > threshold) return true;
      if (button === "down" && !horizontal && y > threshold) return true;
    }
    return false;
  };

  const poll = () => {
    const pads = readPads();
    if (pads.length === 0) {
      sync();
      return;
    }
    const now = performance.now();
    const elapsedMs = Math.min(64, now - lastPollAt);
    lastPollAt = now;
    for (const [index, button] of STANDARD_BUTTONS.entries()) {
      const down = isDown(pads, button, index);
      const state = held.get(button);
      if (down && state === undefined) {
        held.set(button, { repeatAt: now + REPEAT_DELAY_MS });
        if (primed) listener.press(button, false);
      } else if (!down && state !== undefined) {
        held.delete(button);
        if (primed) listener.release(button);
      } else if (down && state !== undefined && isPadDirection(button) && now >= state.repeatAt) {
        state.repeatAt = now + REPEAT_INTERVAL_MS;
        if (primed) listener.press(button, true);
      }
    }
    primed = true;
    const strongest = (axis: number) =>
      pads.reduce((best, pad) => {
        const value = deadzone(pad.axes[axis]);
        return Math.abs(value) > Math.abs(best) ? value : best;
      }, 0);
    listener.sticks({
      left: { x: strongest(0), y: strongest(1) },
      right: { x: strongest(2), y: strongest(3) },
      elapsedMs,
    });
  };

  const sync = () => {
    const hasPad = readPads().length > 0;
    if (hasPad !== connected) {
      connected = hasPad;
      listener.connectedChange(hasPad);
    }
    const shouldPoll = hasPad && document.visibilityState === "visible" && document.hasFocus();
    if (shouldPoll && timer === null) {
      primed = false;
      lastPollAt = performance.now();
      timer = setInterval(poll, POLL_INTERVAL_MS);
    } else if (!shouldPoll && timer !== null) {
      clearInterval(timer);
      timer = null;
      held.clear();
      listener.interrupt();
    }
  };

  window.addEventListener("gamepadconnected", sync);
  window.addEventListener("gamepaddisconnected", sync);
  window.addEventListener("focus", sync);
  window.addEventListener("blur", sync);
  document.addEventListener("visibilitychange", sync);
  sync();
  return () => {
    window.removeEventListener("gamepadconnected", sync);
    window.removeEventListener("gamepaddisconnected", sync);
    window.removeEventListener("focus", sync);
    window.removeEventListener("blur", sync);
    document.removeEventListener("visibilitychange", sync);
    if (timer === null) return;
    clearInterval(timer);
    timer = null;
    listener.interrupt();
  };
}

export function rumble(kind: "open" | "close"): void {
  for (const pad of readPads()) {
    void pad.vibrationActuator
      ?.playEffect("dual-rumble", {
        duration: kind === "open" ? 45 : 25,
        strongMagnitude: kind === "open" ? 0.2 : 0,
        weakMagnitude: 0.4,
      })
      .catch(() => undefined);
  }
}
