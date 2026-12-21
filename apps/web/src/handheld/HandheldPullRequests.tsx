import type { EnvironmentPullRequestEntry } from "@t3tools/client-runtime/pull-request-list-merge";
import { PULL_REQUEST_LIST_PROJECT_LIMIT, type PullRequestListInput } from "@t3tools/contracts";
import { T, useGT } from "gt-react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useState } from "react";

import { RelativeTimeLabel } from "~/components/sidebar/SidebarThreadRow";
import { cn } from "~/lib/utils";
import { useProjects } from "~/state/entities";
import { useEnvironments } from "~/state/environments";
import { usePullRequestList } from "~/state/pullRequests";

import { PadGlyph } from "./PadGlyph";
import {
  pullRequestRepositoryKey,
  readHiddenRepositories,
  saveHiddenRepositories,
} from "./handheldPullRequestFilter";

const focusFirstRow = (node: HTMLElement | null) =>
  (
    node?.querySelector<HTMLElement>("[data-handheld-pull-request]") ??
    node?.querySelector<HTMLElement>("[data-handheld-pull-request-filter]")
  )?.focus({
    preventScroll: true,
  });

export function HandheldPullRequests({
  onOpen,
}: {
  onOpen: (entry: EnvironmentPullRequestEntry) => void;
}) {
  const gt = useGT();
  const { environments } = useEnvironments();
  const projects = useProjects();
  const targets = environments
    .filter((environment) => environment.serverConfig !== null)
    .flatMap((environment) => {
      const projectIds = projects
        .filter(
          (project) => !project.isScratch && project.environmentId === environment.environmentId,
        )
        .map((project) => project.id)
        .slice(0, PULL_REQUEST_LIST_PROJECT_LIMIT);
      if (projectIds.length === 0) return [];
      return [
        {
          environmentId: environment.environmentId,
          input: {
            state: "open",
            involvement: "all",
            limit: 50,
            projectIds,
          } satisfies PullRequestListInput,
        },
      ];
    });
  const list = usePullRequestList(targets);
  const entries = (list.data?.entries ?? []).toSorted((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  );
  const [hidden, setHidden] = useState(readHiddenRepositories);
  const toggleRepository = (key: string) => {
    const next = new Set(hidden);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setHidden(next);
    saveHiddenRepositories(next);
  };
  // Built from every entry, so a hidden repository stays listed and can be shown again.
  const groups = new Map<
    string,
    { readonly key: string; readonly repository: string; count: number }
  >();
  for (const entry of entries) {
    const key = pullRequestRepositoryKey(entry);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, { key, repository: entry.repository, count: 1 });
    else group.count += 1;
  }
  const repositories = [...groups.values()].toSorted((left, right) =>
    left.repository.localeCompare(right.repository),
  );
  const visible = entries.filter((entry) => !hidden.has(pullRequestRepositoryKey(entry)));
  const hiddenCount = entries.length - visible.length;
  return (
    <div
      ref={focusFirstRow}
      data-handheld-pull-requests
      role="region"
      aria-label={gt`Pull requests`}
      className="absolute inset-x-0 top-14 bottom-12 z-48 flex flex-col gap-3 bg-background px-6 pt-1 pb-4"
    >
      <div className="flex shrink-0 items-center gap-3">
        <span className="flex items-center gap-1.5 text-muted-foreground text-sm">
          <PadGlyph button="lb" />
          <T>Threads</T>
        </span>
        <h2 className="px-1 font-medium text-muted-foreground text-sm">
          <T>Open pull requests</T>
          {list.data === null ? null : ` (${visible.length})`}
        </h2>
        {hiddenCount > 0 ? (
          <span className="text-muted-foreground text-sm">
            {gt`${{ count: hiddenCount }} hidden`}
          </span>
        ) : null}
      </div>
      {repositories.length > 1 || hidden.size > 0 ? (
        <div role="group" aria-label={gt`Repositories`} className="flex shrink-0 flex-wrap gap-2">
          {repositories.map((repo) => {
            const shown = !hidden.has(repo.key);
            return (
              <button
                key={repo.key}
                type="button"
                data-handheld-pull-request-filter={repo.key}
                aria-pressed={shown}
                onClick={() => toggleRepository(repo.key)}
                className={cn(
                  "flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  shown ? "bg-card text-foreground" : "text-muted-foreground line-through",
                )}
              >
                {shown ? (
                  <EyeIcon aria-hidden className="size-4" />
                ) : (
                  <EyeOffIcon aria-hidden className="size-4" />
                )}
                {repo.repository}
                <span className="text-muted-foreground tabular-nums">{repo.count}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      <div className="-m-1 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-1 [scrollbar-width:none]">
        {targets.length === 0 ? (
          <p className="px-1 py-2 text-muted-foreground text-sm">
            <T>Add a project with a Git remote to see its pull requests</T>
          </p>
        ) : list.isPending && list.data === null ? (
          <p className="px-1 py-2 text-muted-foreground text-sm">
            <T>Loading pull requests…</T>
          </p>
        ) : list.error !== null && entries.length === 0 ? (
          <p className="px-1 py-2 text-muted-foreground text-sm">
            <T>Could not load pull requests</T>
          </p>
        ) : entries.length === 0 ? (
          <p className="px-1 py-2 text-muted-foreground text-sm">
            <T>No open pull requests</T>
          </p>
        ) : visible.length === 0 ? (
          <p className="px-1 py-2 text-muted-foreground text-sm">
            <T>All pull requests are hidden. Press a repository above to show it again.</T>
          </p>
        ) : (
          visible.map((entry) => (
            <button
              key={`${entry.environmentId} ${entry.url}`}
              type="button"
              data-handheld-pull-request={entry.url}
              onClick={() => onOpen(entry)}
              className="flex shrink-0 flex-col gap-1 rounded-xl border bg-card px-4 py-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className="truncate text-muted-foreground text-xs">
                {entry.projectTitle} · #{entry.number}
              </span>
              <span className="line-clamp-2 font-medium text-base leading-snug">{entry.title}</span>
              <span className="flex items-center gap-1.5 text-muted-foreground text-xs">
                {entry.isDraft ? (
                  <>
                    <T>Draft</T>
                    <span aria-hidden>·</span>
                  </>
                ) : null}
                {entry.author ? (
                  <>
                    {entry.author.login}
                    <span aria-hidden>·</span>
                  </>
                ) : null}
                {entry.headBranch} → {entry.baseBranch}
                <span aria-hidden>·</span>
                <RelativeTimeLabel timestamp={entry.updatedAt} />
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
