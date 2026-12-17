import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { getThreadListOrderedSection } from "@t3tools/client-runtime/state/thread-list";
import { threadWokeAt } from "@t3tools/client-runtime/state/thread-settled";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { useGT } from "gt-react";

import { useProjectLookups } from "~/components/CommandPaletteLookups";
import { resolveThreadLastVisitedAt } from "~/components/Sidebar.logic";
import { resolveSidebarThreadStatus } from "~/components/sidebar/SidebarThreadRow";
import { useNowMinute } from "~/hooks/useNowMinute";
import { useVisibleThreadShells } from "~/state/entities";
import { useUiStateStore } from "~/uiStateStore";

export type ThreadLane = "attention" | "working" | "done";

export interface HandheldThread {
  readonly key: string;
  readonly ref: ScopedThreadRef;
  readonly thread: EnvironmentThreadShell;
  readonly lane: ThreadLane;
  readonly unread: boolean;
  readonly statusLabel: string | null;
  readonly projectTitle: string | null;
}

const ATTENTION = new Set(["approval", "input", "action", "request", "failed", "limited"]);
const WORKING = new Set(["working", "preparing", "waiting", "connecting", "reconnecting"]);

/** Open threads in the sidebar's order, so tabs never shuffle as work starts and stops. */
export function useHandheldThreads(): ReadonlyArray<HandheldThread> {
  const gt = useGT();
  const now = useNowMinute();
  const threads = useVisibleThreadShells();
  const { projectByKey } = useProjectLookups();
  const localVisits = useUiStateStore((state) => state.threadLastVisitedAtById);
  const ordered = [
    ...getThreadListOrderedSection({ threads, section: "pinned", now }),
    ...getThreadListOrderedSection({ threads, section: "active", now }),
  ];
  return ordered.map((thread) => {
    const ref = scopeThreadRef(thread.environmentId, thread.id);
    const key = scopedThreadKey(ref);
    const { status, topStatus, isUnread } = resolveSidebarThreadStatus(
      thread,
      resolveThreadLastVisitedAt(thread.lastVisitedAt, localVisits[key]),
      threadWokeAt(thread, { now }),
      gt,
    );
    return {
      key,
      ref,
      thread,
      lane: ATTENTION.has(status) ? "attention" : WORKING.has(status) ? "working" : "done",
      unread: isUnread,
      statusLabel: topStatus?.label ?? null,
      projectTitle: projectByKey.get(`${thread.environmentId}:${thread.projectId}`)?.title ?? null,
    };
  });
}
