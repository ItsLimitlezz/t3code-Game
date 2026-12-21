import type { HandheldTalkRelease } from "@t3tools/contracts";

import type { ChatComposerHandle } from "~/components/chat/ChatComposer";
import { isTerminalFocused } from "~/lib/terminalFocus";
import { runMainWindowCommand } from "~/shortcuts/dispatcher";
import { activeDictationTarget } from "~/speech/useDictationShortcut";

import {
  isPadDirection,
  rumble,
  startGamepadInput,
  type PadButton,
  type PadDirection,
  type PadSticks,
} from "./gamepadInput";
import { useHandheldStore, type HandheldScene } from "./handheldStore";
import { handheldTarget, subscribeHandheldTargets } from "./handheldTargets";
import { activateFocused, moveFocus, scrollBy, sendKey, topLayer } from "./spatialNavigation";
import { startTouchKeyboardGuard } from "./touchKeyboard";

const HOLD_TO_CONFIRM_MS = 560;
const SCENE_REFRESH_MS = 200;
const COMMENT_FIELD_WAIT_MS = 800;
const DIFF_WAIT_MS = 4_000;
const COMMIT_CONTROL_WAIT_MS = 2_500;
const SCROLL_PX_PER_SECOND = 2_200;
const WHEEL_STICK_THRESHOLD = 0.5;

/** Clockwise from the top of the action wheel. */
export const WHEEL_ACTIONS = [
  "changes",
  "terminal",
  "browser",
  "files",
  "stop",
  "commit",
  "model",
  "new-thread",
  "usage",
] as const;
export type WheelAction = (typeof WHEEL_ACTIONS)[number];

export const WHEEL_SLICE_DEGREES = 360 / WHEEL_ACTIONS.length;

const wheelIndexAt = (degrees: number) =>
  Math.round(degrees / WHEEL_SLICE_DEGREES) % WHEEL_ACTIONS.length;
const WHEEL_INDEX_FOR_DIRECTION: Record<PadDirection, number> = {
  up: wheelIndexAt(0),
  right: wheelIndexAt(90),
  down: wheelIndexAt(180),
  left: wheelIndexAt(270),
};

export type HandheldNotice =
  | "voice-unavailable"
  | "pick-a-change"
  | "nothing-to-commit"
  | "open-a-thread"
  | "nothing-running"
  | "compact-unavailable";

export interface HandheldControllerHost {
  readonly composer: () => ChatComposerHandle | null;
  readonly talkRelease: () => HandheldTalkRelease;
  readonly stepThread: (delta: 1 | -1) => void;
  readonly settleFocusedThread: () => void;
  readonly toggleTextSize: () => void;
  readonly toggleFullscreen: () => void;
  readonly notify: (notice: HandheldNotice) => void;
}

export interface HandheldController {
  readonly press: (button: PadButton, repeat?: boolean) => void;
  readonly release: (button: PadButton) => void;
  readonly openWheel: () => void;
  readonly chooseWheelAction: (action: WheelAction) => void;
  readonly dispose: () => void;
}

type TalkPress = {
  readonly comment: boolean;
  readonly overPanel: boolean;
  released: boolean;
  starting: Promise<void> | null;
  recording: { stop(): Promise<void>; cancel(): void } | null;
};

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Checks once per frame until `read` finds something or the wait runs out. */
async function waitFor<T>(read: () => T | null, timeoutMs: number): Promise<T | null> {
  const deadline = performance.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value !== null || performance.now() > deadline) return value;
    await nextFrame();
  }
}

const isPanelOpen = () =>
  document.querySelector('[data-chat-column-maximized-away="true"]') !== null;

const mainArea = () =>
  document.querySelector<HTMLElement>("[data-handheld-pull-requests]") ??
  document.querySelector<HTMLElement>("[data-handheld-board]") ??
  document.querySelector<HTMLElement>("[data-handheld-main]") ??
  document.body;

/** Turns controller buttons into the actions the hint bar shows for the current scene. */
export function startHandheldController(host: HandheldControllerHost): HandheldController {
  const store = useHandheldStore;
  let talk: TalkPress | null = null;
  let hold: { button: PadButton; timer: ReturnType<typeof setTimeout> } | null = null;
  let lastSceneAt = 0;

  const hasDraft = () => {
    const composer = host.composer();
    return (
      composer !== null &&
      (composer.readSnapshot().value.trim() !== "" || composer.hasPendingAttachments())
    );
  };

  const readScene = (): HandheldScene => {
    const { layer, talking } = store.getState();
    if (talking) return "talk";
    if (layer !== null) return layer;
    if (topLayer() !== null) return "layer";
    const diff = handheldTarget("diff");
    if (diff) return diff.isCommenting() ? "comment" : "changes";
    if (isPanelOpen()) return "panel";
    if (isTerminalFocused()) return "terminal";
    if (handheldTarget("approval")) return "approval";
    return hasDraft() ? "draft" : "chat";
  };

  const refreshScene = () => {
    lastSceneAt = performance.now();
    const scene = readScene();
    const active = document.activeElement;
    const canSelect =
      active instanceof HTMLElement &&
      active !== document.body &&
      !active.matches('[contenteditable="true"],input,textarea,main,[tabindex="-1"]');
    const hasTabs = store.getState().layer === null && handheldTarget("usage") !== null;
    const next = { scene, canSelect, hasDraft: hasDraft(), hasTabs };
    const current = store.getState();
    if (
      current.scene !== scene ||
      current.canSelect !== canSelect ||
      current.hasDraft !== next.hasDraft ||
      current.hasTabs !== hasTabs
    )
      store.setState(next);
    return scene;
  };
  const refreshSceneSoon = () => requestAnimationFrame(refreshScene);

  const runChat = (command: Parameters<NonNullable<ReturnType<typeof chat>>["run"]>[0]) => {
    const target = chat();
    if (target === null) {
      host.notify("open-a-thread");
      return true;
    }
    return target.run(command);
  };
  const chat = () => handheldTarget("chat");
  const runGlobal = (command: Parameters<typeof runMainWindowCommand>[0]) =>
    runMainWindowCommand(command, new KeyboardEvent("keydown"));

  const closeLayer = () => store.setState({ layer: null, wheelIndex: null });

  const commit = async () => {
    const mounted = handheldTarget("commit");
    if (mounted === null && !runChat("threadPanel.toggle")) return;
    const target = await waitFor(() => handheldTarget("commit"), COMMIT_CONTROL_WAIT_MS);
    if (target === null || !target.open()) host.notify("nothing-to-commit");
  };

  const wheelActions: Record<WheelAction, () => void> = {
    changes: () => {
      if (handheldTarget("diff") !== null) return;
      runChat("diff.toggle");
      // The diff mounts before its files arrive.
      void waitFor(() => handheldTarget("diff")?.moveChange(1) || null, DIFF_WAIT_MS).then(
        blurFocused,
      );
    },
    terminal: () => void runChat("terminal.toggle"),
    browser: () => void runGlobal("preview.toggle"),
    files: () => void runGlobal("filePicker.toggle"),
    stop: () => {
      if (!runChat("thread.stop")) host.notify("nothing-running");
    },
    commit: () => void commit(),
    model: () => void runChat("modelPicker.toggle"),
    "new-thread": () => void runGlobal("chat.new"),
    usage: () => void runGlobal("usage.open"),
  };
  const chooseWheelAction = (action: WheelAction) => {
    closeLayer();
    wheelActions[action]();
    refreshSceneSoon();
  };
  const chooseWheelIndex = () => {
    const { wheelIndex } = store.getState();
    const action = wheelIndex === null ? undefined : WHEEL_ACTIONS[wheelIndex];
    if (action === undefined) closeLayer();
    else chooseWheelAction(action);
  };

  const beginTalk = async () => {
    const scene = readScene();
    if (talk !== null || scene === "wheel" || scene === "board" || scene === "pull-requests")
      return;
    const comment = scene === "changes" || scene === "comment";
    if (comment && handheldTarget("diff")?.beginComment() !== true) {
      host.notify("pick-a-change");
      return;
    }
    const press: TalkPress = {
      comment,
      overPanel: scene === "panel",
      released: false,
      starting: null,
      recording: null,
    };
    talk = press;
    // A new comment field takes focus, and only then learns whether it can record.
    const needsFocusedField = comment || scene === "layer";
    const target = needsFocusedField
      ? await waitFor(
          () => {
            const candidate = activeDictationTarget();
            return candidate?.focused && candidate.speech.available ? candidate : null;
          },
          comment ? COMMENT_FIELD_WAIT_MS : 0,
        )
      : activeDictationTarget();
    if (press.released || talk !== press) {
      if (talk === press) talk = null;
      return;
    }
    const phase = target?.speech.state.phase;
    if (target === null || target.disabled || !target.speech.available) {
      talk = null;
      if (scene !== "layer") host.notify("voice-unavailable");
      return;
    }
    if (phase !== "idle" && phase !== "error") {
      talk = null;
      return;
    }
    press.starting = target.speech.start();
    // Felt once the microphone is open, so the first words are not lost.
    void press.starting.then(async () => {
      await nextFrame();
      if (talk === press && activeDictationTarget()?.speech.state.phase === "recording")
        rumble("open");
    });
    press.recording = target.speech.bindRecording();
    store.setState({ talking: true });
  };

  /** `send` follows the setting, `keep` leaves the words to edit, `discard` drops them. */
  const endTalk = (outcome: "send" | "keep" | "discard") => {
    const press = talk;
    if (press === null) return;
    press.released = true;
    if (press.recording === null) return;
    talk = null;
    store.setState({ talking: false });
    rumble("close");
    const { recording, starting, comment, overPanel } = press;
    if (outcome === "discard") {
      recording.cancel();
      return;
    }
    void starting?.then(async () => {
      const composer = host.composer();
      if (outcome === "send" && !comment && composer?.isVoiceInputActive()) {
        composer.submit();
        return;
      }
      await recording.stop();
      if (outcome === "send" && comment) handheldTarget("diff")?.submitComment();
      // The composer holding the words is behind the panel.
      else if (overPanel) handheldTarget("chat")?.run("rightPanel.toggle");
    });
  };

  const cancelHold = () => {
    if (hold === null) return;
    clearTimeout(hold.timer);
    hold = null;
    store.setState({ holding: null });
  };
  const beginHold = (button: PadButton, action: () => void) => {
    cancelHold();
    const timer = setTimeout(() => {
      cancelHold();
      rumble("close");
      action();
      refreshSceneSoon();
    }, HOLD_TO_CONFIRM_MS);
    hold = { button, timer };
    store.setState({ holding: button });
  };

  const closePanel = () => {
    if (chat()?.run("rightPanel.toggle") !== true) sendKey("Escape");
  };
  const clearDraft = () => {
    const speech = activeDictationTarget()?.speech;
    if (speech && speech.state.phase !== "idle") speech.bindRecording().cancel();
    host.composer()?.clearDraft();
  };
  const blurFocused = () => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };

  const pressInScene = (scene: HandheldScene, button: PadButton): void => {
    switch (scene) {
      case "talk":
        if (button === "b") endTalk(host.talkRelease() === "send" ? "keep" : "discard");
        return;
      case "wheel":
        if (button === "a") chooseWheelIndex();
        else if (button === "b") closeLayer();
        else if (isPadDirection(button))
          store.setState({ wheelIndex: WHEEL_INDEX_FOR_DIRECTION[button] });
        return;
      case "board":
        if (button === "b") closeLayer();
        else if (button === "a") activateFocused();
        else if (button === "x") host.settleFocusedThread();
        else if (button === "y") chooseWheelAction("new-thread");
        else if (button === "rb") store.setState({ layer: "pull-requests", wheelIndex: null });
        else if (isPadDirection(button)) moveFocus(button, mainArea());
        return;
      case "pull-requests":
        if (button === "b") closeLayer();
        else if (button === "a") activateFocused();
        else if (button === "lb") store.setState({ layer: "board", wheelIndex: null });
        else if (isPadDirection(button)) moveFocus(button, mainArea());
        return;
      case "layer":
        if (button === "b") sendKey("Escape");
        else if (button === "a") activateFocused();
        else if (isPadDirection(button)) moveFocus(button, mainArea());
        return;
      case "changes": {
        const diff = handheldTarget("diff");
        if (button === "up") diff?.moveChange(-1);
        else if (button === "down") diff?.moveChange(1);
        else if (button === "lb" || button === "left") diff?.moveFile(-1);
        else if (button === "rb" || button === "right") diff?.moveFile(1);
        else if (button === "x") void commit();
        else if (button === "b") closePanel();
        return;
      }
      case "comment": {
        const diff = handheldTarget("diff");
        if (button === "x" || button === "a") diff?.submitComment();
        else if (button === "b") diff?.cancelComment();
        // The closed field hands focus to a nearby control, but the d-pad now picks changes.
        requestAnimationFrame(() => {
          if (!diff?.isCommenting()) blurFocused();
        });
        return;
      }
      case "terminal":
        if (isPadDirection(button)) sendKey(`Arrow${button[0]!.toUpperCase()}${button.slice(1)}`);
        else if (button === "a") sendKey("Enter");
        else if (button === "b") runChat("terminal.toggle");
        return;
      case "approval": {
        const approval = handheldTarget("approval");
        if (button === "a" && approval) beginHold("a", approval.approve);
        else if (button === "y" && approval?.alwaysAllow) beginHold("y", approval.alwaysAllow);
        else if (button === "b" && approval) approval.decline();
        else pressInChat(button, hasDraft());
        return;
      }
      case "panel":
        if (button === "b") closePanel();
        else if (button === "a") activateFocused();
        else pressInChat(button, false);
        return;
      case "draft":
      case "chat":
        pressInChat(button, scene === "draft");
    }
  };
  const pressInChat = (button: PadButton, withDraft: boolean) => {
    if (isPadDirection(button)) moveFocus(button, mainArea());
    else if (button === "lb") host.stepThread(-1);
    else if (button === "rb") host.stepThread(1);
    else if (button === "a") activateFocused();
    else if (button === "x" && withDraft) host.composer()?.submit();
    else if (button === "y") wheelActions["new-thread"]();
    else if (button === "b" && withDraft) beginHold("b", clearDraft);
    else if (button === "b") blurFocused();
  };

  const press = (button: PadButton, repeat = false) => {
    const scene = readScene();
    if (!repeat && scene !== "talk") {
      if (button === "rt") {
        void beginTalk().then(refreshScene);
        return;
      }
      if (button === "lt" && scene !== "layer") {
        openWheel();
        return;
      }
      if (button === "view" && scene !== "layer") {
        store.setState({
          layer: scene === "board" || scene === "pull-requests" ? null : "board",
          wheelIndex: null,
        });
        refreshScene();
        return;
      }
      if (button === "menu") {
        closeLayer();
        runGlobal("commandPalette.toggle");
        refreshSceneSoon();
        return;
      }
      if (button === "r3") {
        host.toggleTextSize();
        return;
      }
      if (button === "l3") {
        host.toggleFullscreen();
        return;
      }
    }
    if (repeat && !isPadDirection(button)) return;
    const usage = store.getState().layer === null ? handheldTarget("usage") : null;
    if (usage && (button === "lb" || button === "rb")) {
      usage.stepMetric(button === "rb" ? 1 : -1);
      refreshScene();
      return;
    }
    pressInScene(scene, button);
    refreshScene();
    refreshSceneSoon();
  };

  const release = (button: PadButton) => {
    if (button === "rt") endTalk(host.talkRelease() === "send" ? "send" : "keep");
    else if (button === "lt" && store.getState().layer === "wheel") chooseWheelIndex();
    if (hold?.button === button) cancelHold();
    refreshScene();
  };

  const openWheel = () => {
    store.setState({ layer: "wheel", wheelIndex: null });
    refreshScene();
  };

  const interrupt = () => {
    cancelHold();
    endTalk("keep");
    if (store.getState().layer === "wheel") closeLayer();
  };

  // The recording can end by itself: a microphone error, or a stop from the composer.
  const syncTalk = () => {
    const press = talk;
    if (press === null || press.recording === null) return;
    const phase = activeDictationTarget()?.speech.state.phase;
    if (phase === "preparing" || phase === "recording" || phase === undefined) return;
    void press.starting?.then(async () => {
      await nextFrame();
      const settled = activeDictationTarget()?.speech.state.phase;
      if (talk !== press || settled === "preparing" || settled === "recording") return;
      talk = null;
      store.setState({ talking: false });
      refreshScene();
    });
  };

  const sticks = ({ left, right, elapsedMs }: PadSticks) => {
    const { layer } = store.getState();
    if (layer === "wheel") {
      const aim = Math.hypot(right.x, right.y) > Math.hypot(left.x, left.y) ? right : left;
      if (Math.hypot(aim.x, aim.y) > WHEEL_STICK_THRESHOLD) {
        const turn = (Math.atan2(aim.y, aim.x) * 180) / Math.PI + 90 + 360;
        const wheelIndex = Math.round(turn / WHEEL_SLICE_DEGREES) % WHEEL_ACTIONS.length;
        if (store.getState().wheelIndex !== wheelIndex) store.setState({ wheelIndex });
      }
    } else if (right.y !== 0) {
      const speed = Math.sign(right.y) * Math.abs(right.y) ** 1.7 * SCROLL_PX_PER_SECOND;
      scrollBy((speed * elapsedMs) / 1000);
    }
    if (performance.now() - lastSceneAt < SCENE_REFRESH_MS) return;
    syncTalk();
    refreshScene();
  };

  // The focus ring shows only while the controller is what moves focus.
  const root = document.documentElement;
  const markPadInput = () => root.setAttribute("data-pad-input", "");
  const leavePad = (event: Event) => {
    if (event.isTrusted) root.removeAttribute("data-pad-input");
  };
  window.addEventListener("pointerdown", leavePad, true);
  window.addEventListener("keydown", leavePad, true);
  document.addEventListener("focusin", refreshSceneSoon);
  document.addEventListener("focusout", refreshSceneSoon);
  const unsubscribeTargets = subscribeHandheldTargets(refreshSceneSoon);
  const stopTouchKeyboardGuard = startTouchKeyboardGuard();
  const stopInput = startGamepadInput({
    press: (button, repeat) => {
      markPadInput();
      press(button, repeat);
    },
    release,
    sticks,
    interrupt,
    connectedChange: (connected) => {
      store.setState({ padConnected: connected });
      if (!connected) root.removeAttribute("data-pad-input");
    },
  });
  refreshSceneSoon();

  return {
    press,
    release,
    openWheel,
    chooseWheelAction,
    dispose: () => {
      stopInput();
      interrupt();
      unsubscribeTargets();
      stopTouchKeyboardGuard();
      window.removeEventListener("pointerdown", leavePad, true);
      window.removeEventListener("keydown", leavePad, true);
      document.removeEventListener("focusin", refreshSceneSoon);
      document.removeEventListener("focusout", refreshSceneSoon);
      root.removeAttribute("data-pad-input");
      closeLayer();
    },
  };
}
