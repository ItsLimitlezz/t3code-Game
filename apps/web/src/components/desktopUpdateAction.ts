import type { DesktopBridge, DesktopUpdateState } from "@t3tools/contracts";
import { getMessages, msg } from "gt-react";

import { resolveDesktopUpdateButtonAction } from "./desktopUpdate.logic";
import { confirmAndInstallLocalUpdate, downloadLocalUpdate } from "./sidebar/SidebarUpdatePill";
import { toastManager } from "./ui/toast";

/** The one step the app's update needs next: install, download, or look for one. */
export function desktopUpdateStep(state: DesktopUpdateState | null) {
  if (state === null || state.status === "disabled") return null;
  const action = resolveDesktopUpdateButtonAction(state);
  return action === "none" ? "check" : action;
}

/** Takes that step. A check that finds an update downloads it, so the next step is the restart. */
export async function advanceDesktopUpdate(
  bridge: DesktopBridge,
  state: DesktopUpdateState,
): Promise<void> {
  const step = desktopUpdateStep(state);
  if (step === "install") return confirmAndInstallLocalUpdate(bridge, state);
  if (step === "download") {
    await downloadLocalUpdate(bridge, { notifyDownloaded: true });
    return;
  }
  if (step === null) return;
  const m = await getMessages();
  const result = await bridge.checkForUpdate().catch(() => null);
  if (result === null || !result.checked) {
    toastManager.add({
      type: "error",
      title: m(msg("Could not check for updates")),
      ...(result?.state.message ? { description: result.state.message } : {}),
    });
    return;
  }
  if (resolveDesktopUpdateButtonAction(result.state) === "download") {
    await downloadLocalUpdate(bridge, { notifyDownloaded: true });
    return;
  }
  if (resolveDesktopUpdateButtonAction(result.state) === "none") {
    toastManager.add({ type: "success", title: m(msg("T3 Code is up to date")) });
  }
}
