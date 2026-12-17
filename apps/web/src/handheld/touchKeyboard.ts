import { isTextField } from "./spatialNavigation";

const TAP_WINDOW_MS = 800;
const SAVED = "handheldInputMode";

function restoreInputMode(field: HTMLElement) {
  const saved = field.dataset[SAVED];
  if (saved === undefined) return;
  if (saved === "") field.removeAttribute("inputmode");
  else field.setAttribute("inputmode", saved);
  delete field.dataset[SAVED];
}

/**
 * Windows opens its touch keyboard whenever a text field gains focus, including focus the app
 * moves there itself. Only a tap on the field should, so other focus gets `inputmode="none"`.
 */
export function startTouchKeyboardGuard(): () => void {
  let lastTap: { target: Node; at: number } | null = null;

  const onPointerDown = (event: PointerEvent) => {
    if (!(event.target instanceof Node)) return;
    lastTap = { target: event.target, at: performance.now() };
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.contains(event.target)) restoreInputMode(active);
  };
  const onFocusIn = (event: FocusEvent) => {
    const field = event.target instanceof Element ? event.target : null;
    if (!isTextField(field) || field.dataset[SAVED] !== undefined) return;
    if (
      lastTap !== null &&
      performance.now() - lastTap.at < TAP_WINDOW_MS &&
      field.contains(lastTap.target)
    ) {
      return;
    }
    field.dataset[SAVED] = field.getAttribute("inputmode") ?? "";
    field.setAttribute("inputmode", "none");
  };
  const onFocusOut = (event: FocusEvent) => {
    if (event.target instanceof HTMLElement) restoreInputMode(event.target);
  };

  window.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("focusin", onFocusIn, true);
  document.addEventListener("focusout", onFocusOut, true);
  return () => {
    window.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("focusin", onFocusIn, true);
    document.removeEventListener("focusout", onFocusOut, true);
    if (document.activeElement instanceof HTMLElement) restoreInputMode(document.activeElement);
  };
}
