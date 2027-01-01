// Puts text on the clipboard. Inside a page of Chess.com the browser refuses the newer way, and the old one still works.
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return; } catch {}
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:0;left:-99px;opacity:0'; const had = document.activeElement; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); had?.focus?.({ preventScroll: true }); if (!ok) throw new Error('The link could not be copied.');
}
