/** Report success only after the browser actually copies the complete text. */
export async function copyText(text: string): Promise<void> {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return; }
  } catch { /* fall back for browsers or embedded previews without clipboard permission */ }
  const input = document.createElement("textarea");
  input.value = text; input.className = "clipboard-fallback"; input.readOnly = true;
  const previous = document.activeElement;
  document.body.append(input); input.select();
  try {
    if (!document.execCommand("copy")) throw new Error("Clipboard unavailable");
  } finally {
    input.remove();
    if (previous instanceof HTMLElement) previous.focus();
  }
}