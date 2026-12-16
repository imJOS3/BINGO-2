// Asks the browser to confirm before the tab is closed, reloaded or sent to another site.
// Browsers show their own generic dialog; the text cannot be customized.

/** @param {BeforeUnloadEvent} event */
export function confirmBeforeUnload(event) {
  event.preventDefault();
  // Older Chrome/Edge versions need returnValue set to show the dialog.
  event.returnValue = "";
  return "";
}

/**
 * Starts asking before the page unloads. Returns a function that stops it.
 * @param {Pick<Window, "addEventListener" | "removeEventListener"> | undefined} target
 * @returns {() => void}
 */
export function installLeaveGuard(target = globalThis.window) {
  if (!target?.addEventListener) return () => {};
  target.addEventListener("beforeunload", confirmBeforeUnload);
  return () => target.removeEventListener("beforeunload", confirmBeforeUnload);
}
