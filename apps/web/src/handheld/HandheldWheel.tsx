import { useGT } from "gt-react";
import {
  CpuIcon,
  CircleStopIcon,
  FolderIcon,
  GaugeIcon,
  GitCommitHorizontalIcon,
  GitCompareIcon,
  GlobeIcon,
  PlusIcon,
  TerminalIcon,
  type LucideIcon,
} from "lucide-react";
import type { RefObject } from "react";

import { cn } from "~/lib/utils";

import {
  WHEEL_ACTIONS,
  WHEEL_SLICE_DEGREES,
  type HandheldController,
  type WheelAction,
} from "./handheldController";
import { useHandheldStore } from "./handheldStore";

const ICONS: Record<WheelAction, LucideIcon> = {
  changes: GitCompareIcon,
  terminal: TerminalIcon,
  browser: GlobeIcon,
  files: FolderIcon,
  stop: CircleStopIcon,
  commit: GitCommitHorizontalIcon,
  model: CpuIcon,
  "new-thread": PlusIcon,
  usage: GaugeIcon,
};

const CENTER = 50;
const OUTER = 49;
const INNER = 21;
const LABEL_RADIUS = 35.5;
const GAP_DEGREES = 1.1;

const point = (radius: number, degrees: number) => {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return {
    x: CENTER + radius * Math.cos(radians),
    y: CENTER + radius * Math.sin(radians),
  };
};

function segmentPath(index: number): string {
  const start = (index - 0.5) * WHEEL_SLICE_DEGREES;
  const end = start + WHEEL_SLICE_DEGREES;
  // The same gap in degrees is narrower near the center, so the inner corners take more of it.
  const innerGap = (GAP_DEGREES * OUTER) / INNER;
  const corners = [
    point(OUTER, start + GAP_DEGREES),
    point(OUTER, end - GAP_DEGREES),
    point(INNER, end - innerGap),
    point(INNER, start + innerGap),
  ].map(({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`);
  return `M${corners[0]}A${OUTER} ${OUTER} 0 0 1 ${corners[1]}L${corners[2]}A${INNER} ${INNER} 0 0 0 ${corners[3]}Z`;
}

function useWheelText(): Record<WheelAction, { label: string; description: string }> {
  const gt = useGT();
  return {
    changes: { label: gt`Changes`, description: gt`Review the diff` },
    terminal: { label: gt`Terminal`, description: gt`Open or close the shell` },
    browser: { label: gt`Browser`, description: gt`Preview the app` },
    files: { label: gt`Files`, description: gt`Find and open a file` },
    stop: {
      label: gt({ context: "verb, stop the agent" })`Stop`,
      description: gt`End the current turn`,
    },
    commit: {
      label: gt({ context: "verb, git" })`Commit`,
      description: gt`Commit your changes`,
    },
    model: { label: gt`Model`, description: gt`Switch model` },
    "new-thread": { label: gt`New thread`, description: gt`Start something new` },
    usage: { label: gt`Usage`, description: gt`Tokens, cost, and limits` },
  };
}

/** Nine actions around the sticks: hold the trigger, point, let go. */
export function HandheldWheel({
  controllerRef,
}: {
  controllerRef: RefObject<HandheldController | null>;
}) {
  const gt = useGT();
  const text = useWheelText();
  const selected = useHandheldStore((state) => state.wheelIndex);
  const selectedAction = selected === null ? undefined : WHEEL_ACTIONS[selected];
  return (
    <div
      className="fixed inset-x-0 top-0 bottom-12 z-60 grid place-items-center bg-background/94"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget)
          useHandheldStore.setState({ layer: null, wheelIndex: null });
      }}
    >
      <div role="menu" aria-label={gt`Actions`} className="relative size-[min(94vh-3rem,94vw)]">
        <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 size-full">
          {WHEEL_ACTIONS.map((action, index) => (
            <path
              key={action}
              d={segmentPath(index)}
              strokeWidth={0.25}
              className={cn(
                "cursor-pointer",
                index === selected
                  ? "fill-foreground stroke-foreground"
                  : "fill-card stroke-border",
              )}
              onPointerEnter={() => useHandheldStore.setState({ wheelIndex: index })}
              onClick={() => controllerRef.current?.chooseWheelAction(action)}
            />
          ))}
        </svg>
        {WHEEL_ACTIONS.map((action, index) => {
          const Icon = ICONS[action];
          const { x, y } = point(LABEL_RADIUS, index * WHEEL_SLICE_DEGREES);
          return (
            <button
              key={action}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => controllerRef.current?.chooseWheelAction(action)}
              style={{ left: `${x}%`, top: `${y}%` }}
              className={cn(
                "pointer-events-none absolute flex w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 text-center font-medium text-sm leading-tight",
                index === selected ? "text-background" : "text-foreground",
              )}
            >
              <Icon aria-hidden className="size-7" strokeWidth={1.6} />
              {text[action].label}
            </button>
          );
        })}
        <div className="pointer-events-none absolute inset-0 m-auto flex size-[36%] flex-col items-center justify-center text-center">
          <p className="font-semibold text-xl">
            {selectedAction ? text[selectedAction].label : gt`Actions`}
          </p>
          <p className="text-muted-foreground text-sm leading-snug">
            {selectedAction ? text[selectedAction].description : gt`Point with either stick`}
          </p>
        </div>
      </div>
    </div>
  );
}
