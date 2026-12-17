import type { ProviderApprovalDecision, ProviderApprovalOption } from "@t3tools/contracts";
import { T } from "gt-react";
import { useEffect, useRef, type ReactNode } from "react";

import { useStableCallback } from "~/hooks/useStableCallback";
import { cn } from "~/lib/utils";

import { useHandheldStore } from "./handheldStore";
import { registerHandheldTarget } from "./handheldTargets";
import { PadGlyph } from "./PadGlyph";

/** Answers an approval with A, Y and B. Approving is a hold, so a stray press never runs a command. */
export function HandheldApprovalActions({
  options,
  disabled,
  onRespond,
}: {
  options: ReadonlyArray<ProviderApprovalOption>;
  disabled: boolean;
  onRespond: (decision: ProviderApprovalDecision) => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const accept = options.find((option) => option.decision === "accept");
  const always = options.find((option) => option.decision === "acceptForSession");
  const decline =
    options.find((option) => option.decision === "decline") ??
    options.find((option) => option.decision === "cancel");
  const respond = useStableCallback(onRespond);
  const approveDecision = accept?.decision;
  const alwaysDecision = always?.decision;
  const declineDecision = decline?.decision;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- hands this approval's answers to the controller buttons while it can be answered
  useEffect(() => {
    if (disabled || !approveDecision) return;
    return registerHandheldTarget("approval", {
      element: () => rowRef.current,
      approve: () => respond(approveDecision),
      alwaysAllow: alwaysDecision ? () => respond(alwaysDecision) : null,
      decline: () => {
        if (declineDecision) respond(declineDecision);
      },
    });
  }, [alwaysDecision, approveDecision, declineDecision, disabled, respond]);

  return (
    <div ref={rowRef} className="flex min-w-0 flex-1 flex-wrap items-stretch gap-2">
      {accept ? (
        <ApprovalButton
          button="a"
          primary
          disabled={disabled}
          description={accept.warning}
          onClick={() => onRespond(accept.decision)}
        >
          <T context="controller hint: press and hold the button">Hold to approve</T>
        </ApprovalButton>
      ) : null}
      {always ? (
        <ApprovalButton
          button="y"
          disabled={disabled}
          description={always.warning}
          onClick={() => onRespond(always.decision)}
        >
          <T context="controller hint: press and hold the button">Hold to always allow</T>
        </ApprovalButton>
      ) : null}
      {decline ? (
        <ApprovalButton
          button="b"
          disabled={disabled}
          description={decline.warning}
          onClick={() => onRespond(decline.decision)}
        >
          {decline.label}
        </ApprovalButton>
      ) : null}
    </div>
  );
}

function ApprovalButton({
  button,
  primary = false,
  disabled,
  description,
  onClick,
  children,
}: {
  button: "a" | "b" | "y";
  primary?: boolean;
  disabled: boolean;
  description: string | undefined;
  onClick: () => void;
  children: ReactNode;
}) {
  const filling = useHandheldStore((state) => state.holding === button);
  return (
    <button
      type="button"
      disabled={disabled}
      aria-description={description}
      onClick={onClick}
      className={cn(
        "relative flex min-h-11 items-center justify-center gap-2.5 overflow-hidden rounded-xl px-4 font-medium text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-64",
        primary ? "flex-1 bg-primary/55 text-primary-foreground" : "bg-secondary text-foreground",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-0 origin-left transition-transform",
          primary ? "bg-primary" : "bg-foreground/15",
          filling ? "scale-x-100 duration-560 ease-linear" : "scale-x-0 duration-150",
        )}
      />
      <PadGlyph button={button} className="relative" />
      <span className="relative">{children}</span>
    </button>
  );
}
