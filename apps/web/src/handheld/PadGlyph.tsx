import { cva } from "class-variance-authority";

import { useClientSettings } from "~/hooks/useSettings";
import { cn } from "~/lib/utils";

import type { PadButton } from "./gamepadInput";

type GlyphButton = Exclude<PadButton, "up" | "down" | "left" | "right" | "l3"> | "dpad" | "ls";

const isSteamDeck =
  /Linux/.test(navigator.userAgent) &&
  Math.max(screen.width, screen.height) * devicePixelRatio === 1280 &&
  Math.min(screen.width, screen.height) * devicePixelRatio === 800;

// The Steam Deck prints its shoulder buttons differently from Xbox-style controllers.
const SHOULDER_LABELS = isSteamDeck
  ? { lb: "L1", rb: "R1", lt: "L2", rt: "R2" }
  : { lb: "LB", rb: "RB", lt: "LT", rt: "RT" };

const LABELS: Partial<Record<GlyphButton, string>> = {
  a: "A",
  b: "B",
  x: "X",
  y: "Y",
  ls: "L",
  r3: "R",
  ...SHOULDER_LABELS,
};

const glyphVariants = cva(
  "inline-flex h-6 min-w-6 shrink-0 select-none items-center justify-center border-2 px-1 font-sans font-semibold text-xs leading-none",
  {
    defaultVariants: { shape: "face", tone: "plain" },
    variants: {
      shape: {
        face: "rounded-full",
        bumper: "rounded-md px-1.5",
        trigger: "rounded-t-xl rounded-b-md px-1.5",
      },
      tone: {
        plain: "border-current/45 text-current",
        a: "border-pad-a bg-pad-a text-pad-foreground",
        b: "border-pad-b bg-pad-b text-pad-foreground",
        x: "border-pad-x bg-pad-x text-pad-foreground",
        y: "border-pad-y bg-pad-y text-pad-foreground",
      },
    },
  },
);

const SHAPES: Partial<Record<GlyphButton, "bumper" | "trigger">> = {
  lb: "bumper",
  rb: "bumper",
  view: "bumper",
  menu: "bumper",
  lt: "trigger",
  rt: "trigger",
};

const ICON_PATHS: Partial<Record<GlyphButton, string>> = {
  view: "M4 4h10v10H4zM10 10h10v10H10z",
  menu: "M4 7h16M4 12h16M4 17h16",
  dpad: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
};

/** A controller button as printed on the device. Decorative: the text beside it names the action. */
export function PadGlyph({ button, className }: { button: GlyphButton; className?: string }) {
  const colored = useClientSettings((settings) => settings.handheldColorButtons);
  const isFace = button === "a" || button === "b" || button === "x" || button === "y";
  const icon = ICON_PATHS[button];
  return (
    <span
      aria-hidden
      className={cn(
        glyphVariants({
          shape: SHAPES[button] ?? "face",
          tone: colored && isFace ? button : "plain",
        }),
        className,
      )}
    >
      {icon ? (
        <svg
          viewBox="0 0 24 24"
          className="size-3.5 stroke-2 stroke-current"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={icon} />
        </svg>
      ) : (
        LABELS[button]
      )}
    </span>
  );
}
