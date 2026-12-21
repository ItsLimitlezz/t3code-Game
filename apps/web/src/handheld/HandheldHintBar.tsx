import { T, useGT } from "gt-react";
import type { RefObject } from "react";

import { useClientSettings } from "~/hooks/useSettings";
import { cn } from "~/lib/utils";

import type { PadButton } from "./gamepadInput";
import type { HandheldController } from "./handheldController";
import { useHandheldStore, type HandheldScene } from "./handheldStore";
import { PadGlyph } from "./PadGlyph";

type ControllerRef = RefObject<HandheldController | null>;
type Hint = {
  readonly button: Exclude<PadButton, "up" | "down" | "left" | "right" | "l3"> | "dpad" | "ls";
  readonly label: string;
};

function useSceneHints(scene: HandheldScene): ReadonlyArray<Hint> {
  const gt = useGT();
  const canSelect = useHandheldStore((state) => state.canSelect);
  const hasDraft = useHandheldStore((state) => state.hasDraft);
  const release = useClientSettings((settings) => settings.handheldTalkRelease);
  const back: Hint = { button: "b", label: gt({ context: "verb, go back" })`Back` };
  const select: Hint = {
    button: "a",
    label: gt({ context: "verb, press the focused control" })`Select`,
  };
  const scroll: Hint = { button: "r3", label: gt({ context: "verb" })`Scroll` };
  const send: Hint = {
    button: "x",
    label: gt({ context: "verb, send the message" })`Send`,
  };
  const newThread: Hint = { button: "y", label: gt`New thread` };
  switch (scene) {
    case "talk":
      return release === "send"
        ? [
            { button: "rt", label: gt`Let go to send` },
            { button: "b", label: gt`Don't send, keep as draft` },
          ]
        : [
            { button: "rt", label: gt`Let go to finish` },
            { button: "b", label: gt({ context: "verb" })`Discard` },
          ];
    case "wheel":
      return [
        { button: "ls", label: gt`Point, then let go` },
        { button: "b", label: gt({ context: "verb" })`Cancel` },
      ];
    case "board":
      return [
        { button: "a", label: gt({ context: "verb" })`Open` },
        { button: "x", label: gt({ context: "verb, mark a thread as finished" })`Settle` },
        newThread,
        { button: "rb", label: gt`Pull requests` },
        back,
      ];
    case "pull-requests":
      return [
        { button: "a", label: gt({ context: "verb" })`Open` },
        { button: "lb", label: gt`Threads` },
        back,
      ];
    case "layer":
      return [select, back, scroll];
    case "changes":
      return [
        { button: "dpad", label: gt`Pick a change` },
        { button: "rt", label: gt`Comment by voice` },
        { button: "x", label: gt({ context: "verb, git" })`Commit` },
        back,
      ];
    case "comment":
      return [
        { button: "rt", label: gt({ context: "verb, hold to dictate" })`Talk` },
        { button: "x", label: gt`Add comment` },
        { button: "b", label: gt({ context: "verb" })`Discard` },
      ];
    case "panel":
      return [
        select,
        { button: "rt", label: gt({ context: "verb, hold to dictate" })`Talk` },
        scroll,
        back,
      ];
    case "terminal":
      return [
        { button: "dpad", label: gt`Arrow keys` },
        { button: "a", label: gt({ context: "keyboard key" })`Enter` },
        { button: "b", label: gt`Close terminal` },
      ];
    case "approval":
      return [...(hasDraft ? [send] : []), { button: "rt", label: gt`Reply by voice` }, scroll];
    case "draft":
      return [
        send,
        { button: "rt", label: gt`Say more` },
        { button: "b", label: gt`Hold to clear` },
      ];
    case "chat":
      return [
        { button: "rt", label: gt`Hold to talk` },
        ...(canSelect ? [select] : []),
        newThread,
        scroll,
      ];
  }
}

const isPressable = (button: Hint["button"]): button is PadButton & Hint["button"] =>
  button !== "dpad" && button !== "ls" && button !== "r3";

/** Says what each button does right now. Every hint is also a touch button that does it. */
export function HandheldHintBar({ controllerRef }: { controllerRef: ControllerRef }) {
  const gt = useGT();
  const scene = useHandheldStore((state) => state.scene);
  const sceneHints = useSceneHints(scene);
  const hasTabs = useHandheldStore((state) => state.hasTabs);
  const hints: ReadonlyArray<Hint> = hasTabs
    ? [
        { button: "lb", label: gt({ context: "verb, go to the previous tab" })`Previous tab` },
        { button: "rb", label: gt({ context: "verb, go to the next tab" })`Next tab` },
        ...sceneHints.filter((hint) => hint.button !== "lb" && hint.button !== "rb"),
      ]
    : sceneHints;
  const padConnected = useHandheldStore((state) => state.padConnected);
  const showsShortcuts = scene !== "talk" && scene !== "wheel" && scene !== "layer";
  return (
    <footer className="relative z-61 order-2 flex h-12 shrink-0 items-center gap-1 border-t bg-background px-3 text-muted-foreground text-sm">
      {padConnected ? (
        hints.map((hint) => (
          <HintButton key={hint.button} hint={hint} controllerRef={controllerRef} />
        ))
      ) : (
        <p className="min-w-0 truncate px-2.5">
          <T>
            No controller found. Press any button. On a ROG Ally, first set Control mode to Gamepad
            in Command Center.
          </T>
        </p>
      )}
      {showsShortcuts ? (
        <div className="ms-auto flex items-center gap-1">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => controllerRef.current?.openWheel()}
            className={HINT_CLASS}
          >
            <PadGlyph button="lt" />
            {gt`Actions`}
          </button>
          {scene === "board" || scene === "pull-requests" ? null : (
            <HintButton
              hint={{ button: "view", label: gt`Threads` }}
              controllerRef={controllerRef}
            />
          )}
        </div>
      ) : null}
    </footer>
  );
}

const HINT_CLASS =
  "relative flex h-10 shrink-0 touch-none overflow-hidden items-center gap-2 whitespace-nowrap rounded-lg px-2.5 active:bg-accent";

function HintButton({ hint, controllerRef }: { hint: Hint; controllerRef: ControllerRef }) {
  const { button, label } = hint;
  const filling = useHandheldStore((state) => state.holding === button);
  if (!isPressable(button)) {
    return (
      <span className={HINT_CLASS}>
        <PadGlyph button={button} />
        {label}
      </span>
    );
  }
  return (
    <button
      type="button"
      tabIndex={-1}
      className={HINT_CLASS}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        // Keeps focus, and so the target of the action, where it is.
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        controllerRef.current?.press(button);
      }}
      onPointerUp={() => controllerRef.current?.release(button)}
      onPointerCancel={() => controllerRef.current?.release(button)}
      onClick={(event) => {
        // Pointer presses acted above; a screen reader's click arrives alone.
        if (event.detail !== 0) return;
        controllerRef.current?.press(button);
        controllerRef.current?.release(button);
      }}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-0 origin-left bg-foreground/15 transition-transform",
          filling ? "scale-x-100 duration-560 ease-linear" : "scale-x-0 duration-150",
        )}
      />
      <PadGlyph button={button} className="relative" />
      <span className="relative">{label}</span>
    </button>
  );
}
