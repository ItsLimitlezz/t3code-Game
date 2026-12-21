import type { KeybindingCommand } from "@t3tools/contracts";

/** Mounted parts of the app that controller buttons drive. */
interface HandheldTargets {
  /** Runs one of the visible chat's keyboard commands. */
  readonly chat: { readonly run: (command: KeybindingCommand) => boolean };
  readonly approval: {
    readonly element: () => HTMLElement | null;
    readonly approve: () => void;
    readonly alwaysAllow: (() => void) | null;
    readonly decline: () => void;
  };
  readonly diff: {
    readonly element: () => HTMLElement | null;
    readonly isCommenting: () => boolean;
    /** False when there is nothing further that way. */
    readonly moveChange: (delta: 1 | -1) => boolean;
    readonly moveFile: (delta: 1 | -1) => void;
    /** Opens a comment on the selected change; false when none is selected. */
    readonly beginComment: () => boolean;
    readonly submitComment: () => void;
    readonly cancelComment: () => void;
  };
  /** Opens the commit dialog; false when there is nothing to commit. */
  readonly commit: { readonly open: () => boolean };
  /** Steps the Usage page's metric tab (Cost, Tokens, Limits), wrapping around. */
  readonly usage: { readonly stepMetric: (delta: 1 | -1) => void };
}

const registered: { [Name in keyof HandheldTargets]: Array<HandheldTargets[Name]> } = {
  chat: [],
  approval: [],
  diff: [],
  commit: [],
  usage: [],
};
const listeners = new Set<() => void>();

export function registerHandheldTarget<Name extends keyof HandheldTargets>(
  name: Name,
  target: HandheldTargets[Name],
): () => void {
  const targets: Array<HandheldTargets[Name]> = registered[name];
  targets.push(target);
  for (const listener of listeners) listener();
  return () => {
    const index = targets.indexOf(target);
    if (index !== -1) targets.splice(index, 1);
    for (const listener of listeners) listener();
  };
}

const onScreen = (target: HandheldTargets[keyof HandheldTargets]) => {
  const element = "element" in target ? target.element() : undefined;
  return element === undefined
    ? true
    : element !== null &&
        element.getClientRects().length > 0 &&
        element.closest("[inert]") === null;
};

/** The first target on screen, so the oldest of several approvals is answered first. */
export function handheldTarget<Name extends keyof HandheldTargets>(
  name: Name,
): HandheldTargets[Name] | null {
  const targets: Array<HandheldTargets[Name]> = registered[name];
  return targets.find((target) => onScreen(target)) ?? null;
}

export function subscribeHandheldTargets(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
