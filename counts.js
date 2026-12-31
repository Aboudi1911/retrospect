// Adds one to a daily total. Nothing about you is sent. Opening the site once with ?uncounted leaves this browser out.
if (/[?&]uncounted\b/.test(location.search)) try { localStorage.setItem('uncounted', '1'); } catch {}
function count(name) {
  try { if (localStorage.getItem('uncounted')) return; } catch {}
  if (navigator.webdriver || navigator.globalPrivacyControl) return;
  fetch('/api/count', { method: 'POST', body: JSON.stringify({ name }), keepalive: true }).catch(() => {});
}
count('visit');
document.querySelector('.work').addEventListener('click', () => count('to-retrospect'));
document.querySelector('footer a').addEventListener('click', () => count('to-github'));
