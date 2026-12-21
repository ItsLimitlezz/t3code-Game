import * as Schema from "effect/Schema";

import { getLocalStorageItem, setLocalStorageItem } from "~/hooks/useLocalStorage";

const STORAGE_KEY = "t3code:handheld-hidden-pull-request-repositories:v1";
const HiddenRepositoriesSchema = Schema.Array(Schema.String);

export const pullRequestRepositoryKey = (entry: {
  readonly host: string;
  readonly repository: string;
}) => `${entry.host}/${entry.repository}`;

export function readHiddenRepositories(): ReadonlySet<string> {
  try {
    return new Set(getLocalStorageItem(STORAGE_KEY, HiddenRepositoriesSchema) ?? []);
  } catch {
    return new Set();
  }
}

export function saveHiddenRepositories(hidden: ReadonlySet<string>): void {
  try {
    setLocalStorageItem(STORAGE_KEY, [...hidden], HiddenRepositoriesSchema);
  } catch {
    // Storage can be full or blocked; the filter then lasts until the screen closes.
  }
}
