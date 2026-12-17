import { useGT } from "gt-react";
import { PowerIcon } from "lucide-react";

import { Button } from "~/components/ui/button";
import { isElectron } from "~/env";
import { ensureLocalApi } from "~/localApi";

/** Full screen hides the window's close button, and a handheld has no Alt+F4. */
export function HandheldQuitButton() {
  const gt = useGT();
  if (!isElectron) return null;
  const quit = async () => {
    const confirmed = await ensureLocalApi().dialogs.confirm(
      gt`Quit T3 Code? Agents running on this device stop. Agents on your other computers keep going.`,
    );
    // Closing the last window quits the app everywhere except macOS.
    if (confirmed) window.close();
  };
  return (
    <Button
      size="icon-sm"
      variant="ghost"
      aria-label={gt`Quit T3 Code`}
      className="shrink-0 [-webkit-app-region:no-drag]"
      onClick={() => void quit()}
    >
      <PowerIcon />
    </Button>
  );
}
