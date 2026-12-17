import { T } from "gt-react";
import { ArrowUpCircleIcon } from "lucide-react";
import { useState } from "react";

import { advanceDesktopUpdate, desktopUpdateStep } from "~/components/desktopUpdateAction";
import { Button } from "~/components/ui/button";
import { useDesktopUpdateState } from "~/state/desktopUpdate";

/** The sidebar's update button, which this layout hides along with the sidebar. */
export function HandheldUpdateButton() {
  const state = useDesktopUpdateState();
  const [pending, setPending] = useState(false);
  const bridge = window.desktopBridge;
  const step = desktopUpdateStep(state);
  if (!bridge || !state || (step !== "install" && step !== "download")) return null;

  const update = async () => {
    setPending(true);
    await advanceDesktopUpdate(bridge, state);
    setPending(false);
  };
  return (
    <div className="flex shrink-0 [-webkit-app-region:no-drag]">
      <Button size="sm" variant="outline" disabled={pending} onClick={() => void update()}>
        <ArrowUpCircleIcon />
        {step === "install" ? <T>Restart to update</T> : <T>Download update</T>}
      </Button>
    </div>
  );
}
