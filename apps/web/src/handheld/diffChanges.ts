import type { FileDiffMetadata, SelectedLineRange } from "@pierre/diffs";

/** The line range of each changed block, on the new side unless the block only removes lines. */
export function diffChangeRanges(fileDiff: FileDiffMetadata): SelectedLineRange[] {
  return fileDiff.hunks.flatMap((hunk) =>
    hunk.hunkContent.flatMap((content): SelectedLineRange[] => {
      if (content.type !== "change") return [];
      const added = content.additions > 0;
      const side = added ? "additions" : "deletions";
      const start = added
        ? hunk.additionStart + content.additionLineIndex - hunk.additionLineIndex
        : hunk.deletionStart + content.deletionLineIndex - hunk.deletionLineIndex;
      const count = added ? content.additions : content.deletions;
      return [{ start, side, end: start + count - 1, endSide: side }];
    }),
  );
}
