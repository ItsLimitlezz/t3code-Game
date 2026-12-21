import type { EnvironmentPullRequestEntry } from "@t3tools/client-runtime/pull-request-list-merge";
import { resolveThreadActivityTimestamp } from "@t3tools/client-runtime/state/thread-sort";
import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import { useRouter } from "@tanstack/react-router";
import { T, useGT } from "gt-react";
import { BatteryChargingIcon, BatteryMediumIcon } from "lucide-react";
import { useEffect, useRef } from "react";

import { useComposerHandleContext } from "~/composerHandleContext";
import { RelativeTimeLabel } from "~/components/sidebar/SidebarThreadRow";
import { toastManager } from "~/components/ui/toast";
import { isElectron } from "~/env";
import { getClientSettings, updateClientSettings, useClientSettings } from "~/hooks/useSettings";
import { useNowMinute } from "~/hooks/useNowMinute";
import { useStableCallback } from "~/hooks/useStableCallback";
import { useThreadActions } from "~/hooks/useThreadActions";
import { useThreadRouteRef, useThreadRouteTarget } from "~/hooks/useThreadRouteTarget";
import { cn } from "~/lib/utils";
import { buildThreadRouteParams } from "~/threadRoutes";
import { formatShortTimestamp } from "~/timestampFormat";

import { HandheldHintBar } from "./HandheldHintBar";
import { HandheldBrowserButton } from "./HandheldBrowserButton";
import { HandheldQuitButton } from "./HandheldQuitButton";
import { HandheldUpdateButton } from "./HandheldUpdateButton";
import { HandheldPullRequests } from "./HandheldPullRequests";
import { HandheldTalkOverlay } from "./HandheldTalkOverlay";
import { HandheldWheel } from "./HandheldWheel";
import {
  startHandheldController,
  type HandheldController,
  type HandheldNotice,
} from "./handheldController";
import { supportsCompactText } from "./handheldMode";
import { useHandheldStore } from "./handheldStore";
import { PadGlyph } from "./PadGlyph";
import { toggleFullscreen, useBattery, useWindowFullscreen } from "./systemStatus";
import { useHandheldThreads, type HandheldThread, type ThreadLane } from "./useHandheldThreads";

const DOT_TONES: Record<ThreadLane, string> = {
  attention: "bg-warning",
  working: "bg-primary",
  done: "bg-success",
};

function StatusDot({ lane, quiet = false }: { lane: ThreadLane; quiet?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-2 shrink-0 rounded-full",
        quiet ? "bg-muted-foreground/50" : DOT_TONES[lane],
      )}
    />
  );
}

/** The controller layout around the page: thread tabs above it, button hints below, layers over it. */
export function HandheldShell({ showThreads }: { showThreads: boolean }) {
  const gt = useGT();
  const router = useRouter();
  const composerRef = useComposerHandleContext();
  const threads = useHandheldThreads();
  const { settleThread } = useThreadActions();
  const currentRef = useThreadRouteRef();
  const currentKey = currentRef === null ? null : scopedThreadKey(currentRef);
  const layer = useHandheldStore((state) => state.layer);
  const controllerRef = useRef<HandheldController | null>(null);

  const openPullRequest = (entry: EnvironmentPullRequestEntry) => {
    useHandheldStore.setState({ layer: null });
    void router.navigate({
      to: "/pull-requests",
      search: {
        state: "open",
        involvement: "all",
        repository: entry.repository,
        number: entry.number,
        selectedProjectId: entry.projectId,
        selectedEnvironmentId: entry.environmentId,
        selectedHost: entry.host,
      },
    });
  };
  const openThread = (thread: HandheldThread) => {
    useHandheldStore.setState({ layer: null });
    void router.navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(thread.ref),
    });
  };
  const stepThread = useStableCallback((delta: 1 | -1) => {
    const index = threads.findIndex((thread) => thread.key === currentKey);
    const start = index === -1 ? (delta === 1 ? -1 : threads.length) : index;
    const next = threads[(start + delta + threads.length) % Math.max(1, threads.length)];
    if (next) openThread(next);
  });
  const settleFocusedThread = useStableCallback(() => {
    const card = document.activeElement?.closest<HTMLElement>("[data-handheld-thread]");
    const thread = threads.find((entry) => entry.key === card?.dataset.handheldThread);
    if (thread) void settleThread(thread.ref);
  });
  const notify = useStableCallback((notice: HandheldNotice) => {
    const titles: Record<HandheldNotice, string> = {
      "voice-unavailable": gt`Set up voice input to talk`,
      "pick-a-change": gt`Pick a change with the D-pad, then talk`,
      "nothing-to-commit": gt`Nothing to commit`,
      "open-a-thread": gt`Open a thread first`,
      "nothing-running": gt`Nothing is running`,
      "compact-unavailable": gt`Compact text needs a 1080p screen`,
    };
    toastManager.add({
      type: "info",
      title: titles[notice],
      ...(notice === "voice-unavailable"
        ? {
            actionProps: {
              children: gt`Open voice settings`,
              onClick: () => void router.navigate({ to: "/settings/voice" }),
            },
          }
        : {}),
    });
  });
  const toggleTextSize = useStableCallback(() => {
    const { innerWidth: width, devicePixelRatio } = window;
    if (!supportsCompactText({ width, devicePixelRatio })) {
      notify("compact-unavailable");
      return;
    }
    const { handheldTextSize } = getClientSettings();
    void updateClientSettings({
      handheldTextSize: handheldTextSize === "large" ? "compact" : "large",
    });
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reads controllers for as long as the handheld layout is on screen
  useEffect(() => {
    const controller = startHandheldController({
      composer: () => composerRef?.current ?? null,
      talkRelease: () => getClientSettings().handheldTalkRelease,
      stepThread,
      settleFocusedThread,
      toggleTextSize,
      toggleFullscreen: () => void toggleFullscreen(),
      notify,
    });
    controllerRef.current = controller;
    return () => {
      controllerRef.current = null;
      controller.dispose();
    };
  }, [composerRef, notify, settleFocusedThread, stepThread, toggleTextSize]);

  return (
    <>
      {showThreads ? (
        <HandheldTopBar
          threads={threads}
          currentKey={currentKey}
          onOpenThread={openThread}
          onStep={stepThread}
        />
      ) : null}
      {layer === "board" ? <HandheldBoard threads={threads} onOpenThread={openThread} /> : null}
      {layer === "pull-requests" ? <HandheldPullRequests onOpen={openPullRequest} /> : null}
      <HandheldTalkOverlay />
      <HandheldHintBar controllerRef={controllerRef} />
      {layer === "wheel" ? <HandheldWheel controllerRef={controllerRef} /> : null}
    </>
  );
}

function HandheldTopBar({
  threads,
  currentKey,
  onOpenThread,
  onStep,
}: {
  threads: ReadonlyArray<HandheldThread>;
  currentKey: string | null;
  onOpenThread: (thread: HandheldThread) => void;
  onStep: (delta: 1 | -1) => void;
}) {
  const gt = useGT();
  const isDraft = useThreadRouteTarget()?.kind === "draft";
  const boardOpen = useHandheldStore(
    (state) => state.layer === "board" || state.layer === "pull-requests",
  );
  const fullscreen = useWindowFullscreen();
  return (
    <header
      className={cn(
        "flex h-14 shrink-0 items-center gap-3 bg-background ps-4 pe-4",
        isElectron && "drag-region",
        isElectron && !fullscreen && "wco:pe-(--workspace-native-controls-inset)",
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={gt`Previous thread`}
        onClick={() => onStep(-1)}
        className="text-muted-foreground [-webkit-app-region:no-drag]"
      >
        <PadGlyph button="lb" />
      </button>
      <nav
        aria-label={gt`Threads`}
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]"
      >
        {isDraft ? (
          <span className="flex h-9 shrink-0 items-center rounded-lg bg-accent px-3 font-medium text-sm">
            <T>New thread</T>
          </span>
        ) : null}
        {threads.map((entry) => (
          <ThreadTab
            key={entry.key}
            entry={entry}
            current={entry.key === currentKey}
            onOpen={() => onOpenThread(entry)}
          />
        ))}
      </nav>
      <button
        type="button"
        tabIndex={-1}
        aria-label={gt`Next thread`}
        onClick={() => onStep(1)}
        className="text-muted-foreground [-webkit-app-region:no-drag]"
      >
        <PadGlyph button="rb" />
      </button>
      {boardOpen ? null : <HandheldStatusButtons />}
      <SystemStatus />
      <HandheldQuitButton />
    </header>
  );
}

/** In the top bar, or on the board while it covers the page so the D-pad can reach them. */
function HandheldStatusButtons() {
  return (
    <>
      <HandheldBrowserButton />
      <HandheldUpdateButton />
    </>
  );
}

const revealTab = (node: HTMLElement | null) =>
  node?.scrollIntoView({ block: "nearest", inline: "nearest" });

function ThreadTab({
  entry,
  current,
  onOpen,
}: {
  entry: HandheldThread;
  current: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      ref={current ? revealTab : undefined}
      type="button"
      tabIndex={-1}
      aria-current={current ? "page" : undefined}
      onClick={onOpen}
      className={cn(
        "flex h-9 max-w-64 shrink-0 items-center gap-2 rounded-lg px-3 text-sm [-webkit-app-region:no-drag]",
        current ? "bg-accent font-medium text-foreground" : "text-muted-foreground",
      )}
    >
      <StatusDot lane={entry.lane} quiet={entry.lane === "done" && !entry.unread} />
      <span className="truncate">{entry.thread.title}</span>
      {entry.statusLabel ? <span className="sr-only">{entry.statusLabel}</span> : null}
    </button>
  );
}

function SystemStatus() {
  const gt = useGT();
  const now = useNowMinute();
  const timestampFormat = useClientSettings((settings) => settings.timestampFormat);
  const battery = useBattery();
  const BatteryIcon = battery?.charging ? BatteryChargingIcon : BatteryMediumIcon;
  return (
    <div className="flex shrink-0 items-center gap-3 text-muted-foreground text-sm tabular-nums">
      <span>{formatShortTimestamp(now, timestampFormat)}</span>
      {battery ? (
        <span
          className="flex items-center gap-1.5"
          aria-label={gt`Battery ${{ percent: battery.percent }}%`}
        >
          <BatteryIcon aria-hidden className="size-4" />
          {battery.percent}%
        </span>
      ) : null}
    </div>
  );
}

const focusFirstCard = (node: HTMLElement | null) =>
  node?.querySelector<HTMLElement>("[data-handheld-thread]")?.focus({ preventScroll: true });

function HandheldBoard({
  threads,
  onOpenThread,
}: {
  threads: ReadonlyArray<HandheldThread>;
  onOpenThread: (thread: HandheldThread) => void;
}) {
  const gt = useGT();
  const lanes: ReadonlyArray<{ lane: ThreadLane; title: string; empty: string }> = [
    { lane: "attention", title: gt`Needs you`, empty: gt`Nothing is waiting on you` },
    { lane: "working", title: gt`Working`, empty: gt`No agents are working` },
    { lane: "done", title: gt`Done`, empty: gt`No finished threads` },
  ];
  return (
    <div
      ref={focusFirstCard}
      data-handheld-board
      role="region"
      aria-label={gt`All threads`}
      className="absolute inset-x-0 top-14 bottom-12 z-48 flex flex-col gap-3 bg-background px-6 pt-1 pb-4"
    >
      <div className="flex shrink-0 items-center gap-3">
        <span className="font-medium text-sm">
          <T>Threads</T>
        </span>
        <span className="flex items-center gap-1.5 text-muted-foreground text-sm">
          <PadGlyph button="rb" />
          <T>Pull requests</T>
        </span>
        <HandheldStatusButtons />
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-3 gap-5">
        {lanes.map(({ lane, title, empty }) => {
          const entries = threads.filter((entry) => entry.lane === lane);
          return (
            <section key={lane} aria-label={title} className="flex min-h-0 flex-col gap-2">
              <h2 className="flex items-center gap-2 px-1 font-medium text-muted-foreground text-sm">
                <StatusDot lane={lane} />
                {title}
              </h2>
              <div className="-m-1 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-1 [scrollbar-width:none]">
                {entries.length === 0 ? (
                  <p className="px-1 py-2 text-muted-foreground text-sm">{empty}</p>
                ) : (
                  entries.map((entry) => (
                    <ThreadCard key={entry.key} entry={entry} onOpen={() => onOpenThread(entry)} />
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function ThreadCard({ entry, onOpen }: { entry: HandheldThread; onOpen: () => void }) {
  return (
    <button
      type="button"
      data-handheld-thread={entry.key}
      onClick={onOpen}
      className="flex shrink-0 flex-col gap-1 rounded-xl border bg-card px-4 py-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      {entry.projectTitle ? (
        <span className="truncate text-muted-foreground text-xs">{entry.projectTitle}</span>
      ) : null}
      <span className="line-clamp-2 font-medium text-base leading-snug">{entry.thread.title}</span>
      <span className="flex items-center gap-1.5 text-muted-foreground text-xs">
        {entry.statusLabel ? <span className="truncate">{entry.statusLabel}</span> : null}
        {entry.statusLabel ? <span aria-hidden>·</span> : null}
        <RelativeTimeLabel timestamp={resolveThreadActivityTimestamp(entry.thread)} />
      </span>
    </button>
  );
}
