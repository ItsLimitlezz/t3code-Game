import { T } from "gt-react";
import { ArrowUpCircleIcon } from "lucide-react";
import { useState } from "react";

import { resolveDesktopUpdateButtonAction } from "~/components/desktopUpdate.logic";
import {
  confirmAndInstallLocalUpdate,
  downloadLocalUpdate,
} from "~/components/sidebar/SidebarUpdatePill";
import { Button } from "~/components/ui/button";
import { useDesktopUpdateState } from "~/state/desktopUpdate";

/** The sidebar's update button, which this layout hides along with the sidebar. */
export function HandheldUpdateButton() {
  const state = useDesktopUpdateState();
  const [pending, setPending] = useState(false);
  const bridge = window.desktopBridge;
  const action = state ? resolveDesktopUpdateButtonAction(state) : "none";
  if (!bridge || !state || action === "none") return null;

  const update = async () => {
    setPending(true);
    await (action === "install"
      ? confirmAndInstallLocalUpdate(bridge, state)
      : downloadLocalUpdate(bridge, { notifyDownloaded: false }));
    setPending(false);
  };
  return (
    <div className="flex shrink-0 [-webkit-app-region:no-drag]">
      <Button size="sm" variant="outline" disabled={pending} onClick={() => void update()}>
        <ArrowUpCircleIcon />
        {action === "install" ? <T>Restart to update</T> : <T>Download update</T>}
      </Button>
    </div>
  );
}
