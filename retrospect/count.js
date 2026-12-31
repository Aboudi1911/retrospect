// Adds one to a daily total on aboudirazzo.uk: that Retrospect was opened, or that a game was reviewed and how many positions it had.
// Never who you are or which game. A browser that opened the site with ?uncounted is left out.
export function count(name, more) {
  try { if (localStorage.getItem('uncounted')) return; } catch {}
  if (location.hostname !== 'aboudirazzo.uk' || navigator.webdriver || navigator.globalPrivacyControl) return;
  fetch('/api/count', { method: 'POST', body: JSON.stringify({ name, ...more }), keepalive: true }).catch(() => {});
}
count('open'); // once, as the page loads
