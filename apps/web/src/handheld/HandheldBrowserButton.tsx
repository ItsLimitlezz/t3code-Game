import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import { useGT } from "gt-react";
import { GlobeIcon, SmartphoneIcon, XIcon } from "lucide-react";

import { Button } from "~/components/ui/button";
import { useThreadRouteRef } from "~/hooks/useThreadRouteTarget";
import { usePreviewMiniPlayerStore } from "~/previewMiniPlayerStore";
import { useRightPanelStore } from "~/rightPanelStore";

/**
 * Stands in for the floating preview, which this layout leaves out: it pushes the chat aside on
 * a small screen, and its controls only appear on hover.
 */
export function HandheldBrowserButton() {
  const gt = useGT();
  const threadRef = useThreadRouteRef();
  const threadKey = threadRef === null ? null : scopedThreadKey(threadRef);
  const source = usePreviewMiniPlayerStore((state) =>
    threadKey === null ? null : (state.byThreadKey[threadKey]?.source ?? null),
  );
  const panelOpen = useRightPanelStore((state) =>
    threadKey === null ? false : state.byThreadKey[threadKey]?.isOpen === true,
  );
  // Another thread's browser cannot open in this thread's panel.
  if (threadRef === null || source === null || panelOpen) return null;
  if (source.kind === "browser" && source.threadId !== undefined) return null;

  const show = () => {
    usePreviewMiniPlayerStore.getState().close(threadRef);
    if (source.kind === "browser") {
      useRightPanelStore.getState().openBrowser(threadRef, source.tabId);
    } else {
      const { hostId, deviceId, platform, name } = source;
      useRightPanelStore.getState().openDevice(threadRef, { hostId, deviceId, platform, name });
    }
  };
  const label = source.kind === "browser" ? gt`Browser` : source.name;
  return (
    <div className="flex shrink-0 items-center gap-0.5 [-webkit-app-region:no-drag]">
      <Button size="sm" variant="outline" onClick={show}>
        {source.kind === "browser" ? <GlobeIcon /> : <SmartphoneIcon />}
        {label}
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={gt`Hide ${{ name: label }}`}
        onClick={() => usePreviewMiniPlayerStore.getState().close(threadRef)}
      >
        <XIcon />
      </Button>
    </div>
  );
}
